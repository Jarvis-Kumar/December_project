import crypto from 'crypto';
import { Resend } from 'resend';
import { adminDb } from '../firebaseAdmin';
import { canUseFirestoreAdmin, markFirestoreAdminError, withFirestoreTimeout } from '../firestoreHealth';
import { config } from '../config';
import { apiProviderRegistry } from '../apiProviderRegistry';
import { redisGet, redisLpush, redisLrange, redisLtrim, redisSet } from '../../lib/redis';
import {
  buildCreditBalanceTemplate,
  buildCreatorPayoutTemplate,
  buildLoginAlertTemplate,
  buildLoginOtpTemplate,
  buildMarketplaceOrderTemplate,
  buildPasswordResetTemplate,
  buildRazorpayConfirmationTemplate,
  buildSecurityNotificationTemplate,
  buildSubscriptionStatusTemplate,
  buildSupportConfirmationTemplate,
  buildSupportInternalAlertTemplate,
  buildTeamInvitationTemplate,
  buildVerificationTemplate,
  buildWelcomeTemplate,
} from './emailTemplates';

const EMAIL_REGEX = /^[^\s@]{1,64}@[^\s@]{1,253}\.[^\s@]{2,}$/;
const SUPPORT_INBOX = 'algoeditofficial@gmail.com';

const idempotencyCache = new Map<string, { id: string; sentAt: string }>();
const processedWebhookEvents = new Set<string>();
const suppressedRecipients = new Map<string, { reason: string; updatedAt: string }>();

export interface SendTransactionalEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  category: string;
  idempotencyKey?: string;
  replyTo?: string;
  tags?: Array<{ name: string; value: string }>;
}

export interface EmailDispatchResult {
  success: boolean;
  provider: 'Resend' | 'LogOnly' | 'Suppressed' | 'Deduplicated';
  id: string | null;
  status: string;
  skippedDuplicate?: boolean;
  suppressed?: boolean;
  error?: string;
}

function normalizeEmailAddress(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  if (/[\r\n]/.test(email)) return false;
  return EMAIL_REGEX.test(email.trim());
}

function sanitizeHeaderField(val: string, maxLength: number = 200): string {
  return String(val || '').replace(/[\r\n]+/g, ' ').trim().slice(0, maxLength);
}

function sanitizeResendTagValue(val: string): string {
  return String(val || 'GENERAL')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64) || 'GENERAL';
}

export class EmailService {
  private getAppUrl(): string {
    return process.env.APP_URL || 'https://algoedit.ai';
  }

  private async isSuppressed(normalizedEmail: string): Promise<boolean> {
    if (suppressedRecipients.has(normalizedEmail)) return true;
    if (!canUseFirestoreAdmin()) return false;
    try {
      const docSnap = await withFirestoreTimeout(
        adminDb.collection('email_suppressions').doc(normalizedEmail).get(),
        1200
      );
      if (docSnap.exists) {
        const data = docSnap.data() || {};
        suppressedRecipients.set(normalizedEmail, {
          reason: String(data.reason || 'bounced_or_complained'),
          updatedAt: String(data.updatedAt || new Date().toISOString()),
        });
        return true;
      }
    } catch (err) {
      markFirestoreAdminError(err);
    }
    return false;
  }

  private async checkIdempotency(idempotencyKey?: string): Promise<{ id: string; sentAt: string } | null> {
    if (!idempotencyKey) return null;
    const localHit = idempotencyCache.get(idempotencyKey);
    if (localHit) return localHit;

    try {
      const redisHit = await redisGet<{ id: string; sentAt: string }>(`email:idem:${idempotencyKey}`);
      if (redisHit && redisHit.id) {
        idempotencyCache.set(idempotencyKey, redisHit);
        return redisHit;
      }
    } catch {
      // Fall through cleanly if Redis is unreachable
    }

    if (canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(
          adminDb.collection('sent_emails_idempotency').doc(idempotencyKey).get(),
          1200
        );
        if (snap.exists) {
          const data = snap.data() as { id?: string; sentAt?: string };
          const entry = { id: data.id || idempotencyKey, sentAt: data.sentAt || new Date().toISOString() };
          idempotencyCache.set(idempotencyKey, entry);
          return entry;
        }
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }

    return null;
  }

  private async markIdempotency(idempotencyKey: string | undefined, emailId: string): Promise<void> {
    if (!idempotencyKey) return;
    const record = { id: emailId, sentAt: new Date().toISOString() };
    idempotencyCache.set(idempotencyKey, record);

    try {
      await redisSet(`email:idem:${idempotencyKey}`, record, 60 * 60 * 24 * 7);
    } catch {
      // Non-fatal
    }

    if (canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection('sent_emails_idempotency').doc(idempotencyKey).set(record),
          1200
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
  }

  private async persistEmailLog(record: Record<string, unknown>): Promise<void> {
    const recipientKey = normalizeEmailAddress(String(record.to || ''));
    if (recipientKey) {
      try {
        await redisLpush(`email:logs:${recipientKey}`, record);
        await redisLtrim(`email:logs:${recipientKey}`, 0, 49);
      } catch {
        // Non-fatal if Redis is unavailable
      }
    }
    if (!canUseFirestoreAdmin()) return;
    try {
      await withFirestoreTimeout(
        adminDb.collection('sent_emails').doc(String(record.id)).set(record, { merge: true }),
        1500
      );
    } catch (err) {
      markFirestoreAdminError(err);
    }
  }

  async getEmailLogs(email: string, limitCount: number = 20): Promise<Array<Record<string, unknown>>> {
    const recipientKey = normalizeEmailAddress(email);
    if (!recipientKey) return [];
    const redisLogs = await redisLrange<Record<string, unknown>>(`email:logs:${recipientKey}`, 0, Math.max(0, limitCount - 1));
    if (redisLogs.length > 0) {
      return redisLogs;
    }
    if (canUseFirestoreAdmin()) {
      try {
        const snapshot = await withFirestoreTimeout(
          adminDb
            .collection('sent_emails')
            .where('to', '==', recipientKey)
            .limit(limitCount)
            .get(),
          1500
        );
        return snapshot.docs
          .map((d) => ({ ...d.data(), id: d.id }))
          .sort((a: any, b: any) => String(b.sentAt || '').localeCompare(String(a.sentAt || '')));
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
    return [];
  }

  /**
   * Core Resend transactional dispatcher with validation, suppression check,
   * idempotency deduplication, safe error handling, and Firestore audit logging.
   */
  async sendTransactionalEmail(options: SendTransactionalEmailOptions): Promise<EmailDispatchResult> {
    const recipient = normalizeEmailAddress(options.to);
    const subject = sanitizeHeaderField(options.subject, 240);
    const category = sanitizeResendTagValue(options.category);

    if (!isValidEmailAddress(recipient)) {
      return {
        success: false,
        provider: 'LogOnly',
        id: null,
        status: 'INVALID_RECIPIENT',
        error: 'Invalid recipient email address.',
      };
    }

    if (!subject || (!options.html && !options.text)) {
      return {
        success: false,
        provider: 'LogOnly',
        id: null,
        status: 'INVALID_CONTENT',
        error: 'Email subject and content are required.',
      };
    }

    if (await this.isSuppressed(recipient)) {
      return {
        success: false,
        provider: 'Suppressed',
        id: null,
        status: 'SUPPRESSED_BOUNCE_OR_COMPLAINT',
        suppressed: true,
        error: 'Recipient address is suppressed due to prior bounce or complaint.',
      };
    }

    const existing = await this.checkIdempotency(options.idempotencyKey);
    if (existing) {
      return {
        success: true,
        provider: 'Deduplicated',
        id: existing.id,
        status: 'DEDUPLICATED',
        skippedDuplicate: true,
      };
    }

    const fallbackId = `mail_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const resendEnabled = apiProviderRegistry.isProviderEnabled('resend');
    const resendFields = apiProviderRegistry.getProviderFields('resend');
    const resendKey = apiProviderRegistry.getCredential('resend', 'apiKey') || '';
    const fromEmail = resendFields.fromEmail || process.env.RESEND_FROM_EMAIL || config.resend.fromEmail || 'Algoedit <onboarding@resend.dev>';

    if (!resendEnabled) {
      return {
        success: false,
        provider: 'LogOnly',
        id: fallbackId,
        status: 'PROVIDER_DISABLED',
        error: 'Resend email integration is currently disabled in the API Registry.',
      };
    }

    if (!resendKey) {
      const record = {
        id: fallbackId,
        to: recipient,
        subject,
        htmlContent: options.html,
        category,
        provider: 'LogOnly',
        sentAt: new Date().toISOString(),
        status: 'LOGGED_NO_API_KEY',
      };
      await this.persistEmailLog(record);
      return {
        success: false,
        provider: 'LogOnly',
        id: fallbackId,
        status: 'RESEND_NOT_CONFIGURED',
        error: 'RESEND_API_KEY is not configured on the server.',
      };
    }

    const start = Date.now();
    try {
      const resendClient = new Resend(resendKey);
      const replyTo = options.replyTo && isValidEmailAddress(options.replyTo) ? options.replyTo.trim() : undefined;
      const sendOptions = options.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined;

      const payload = {
        from: fromEmail,
        to: [recipient],
        subject,
        html: options.html,
        ...(options.text ? { text: options.text } : {}),
        ...(replyTo ? { replyTo } : {}),
        tags: [
          { name: 'category', value: category },
          ...(options.tags || []).map((t) => ({
            name: sanitizeResendTagValue(t.name),
            value: sanitizeResendTagValue(t.value),
          })),
        ],
      };

      const { data, error } = await resendClient.emails.send(payload, sendOptions);

      if (error) {
        apiProviderRegistry.recordFailure('resend', error.message, Date.now() - start);
        const record = {
          id: fallbackId,
          to: recipient,
          subject,
          category,
          provider: 'Resend',
          sentAt: new Date().toISOString(),
          status: 'DELIVERY_FAILED',
          errorMessage: error.message,
        };
        await this.persistEmailLog(record);
        return {
          success: false,
          provider: 'Resend',
          id: fallbackId,
          status: 'DELIVERY_FAILED',
          error: error.message,
        };
      }

      const deliveredId = data?.id || fallbackId;
      apiProviderRegistry.recordSuccess('resend', Date.now() - start);
      await this.markIdempotency(options.idempotencyKey, deliveredId);

      await this.persistEmailLog({
        id: deliveredId,
        to: recipient,
        subject,
        htmlContent: options.html,
        category,
        provider: 'Resend',
        sentAt: new Date().toISOString(),
        status: 'SENT',
      });

      return {
        success: true,
        provider: 'Resend',
        id: deliveredId,
        status: 'SENT',
      };
    } catch (err: any) {
      const message = err?.message || 'Unexpected Resend API failure.';
      apiProviderRegistry.recordFailure('resend', err, Date.now() - start);
      await this.persistEmailLog({
        id: fallbackId,
        to: recipient,
        subject,
        category,
        provider: 'Resend',
        sentAt: new Date().toISOString(),
        status: 'DELIVERY_ERROR',
        errorMessage: message,
      });
      return {
        success: false,
        provider: 'Resend',
        id: fallbackId,
        status: 'DELIVERY_ERROR',
        error: message,
      };
    }
  }

  /**
   * Backwards-compatible wrapper used by existing billing/enterprise callers.
   */
  async sendEmail(
    to: string,
    subject: string,
    htmlContent: string,
    category: string,
    idempotencyKey?: string
  ): Promise<void> {
    await this.sendTransactionalEmail({
      to,
      subject,
      html: htmlContent,
      category,
      idempotencyKey,
    });
  }

  // 1. New user registration & email verification
  async sendVerificationEmail(
    to: string,
    params: { userName?: string; verificationUrl: string; expiresHours?: number; idempotencyKey?: string }
  ): Promise<EmailDispatchResult> {
    const tpl = buildVerificationTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'EMAIL_VERIFICATION',
      idempotencyKey: params.idempotencyKey,
    });
  }

  async sendWelcomeEmail(to: string, userName: string, tierName?: string, initialCredits?: number, idempotencyKey?: string) {
    const tpl = buildWelcomeTemplate({ userName, tierName, initialCredits, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'WELCOME',
      idempotencyKey,
    });
  }

  // 2. Login OTP & auth security codes
  async sendLoginOtpEmail(
    to: string,
    params: { userName?: string; otpCode: string; expiresMinutes?: number; ipAddress?: string; idempotencyKey?: string }
  ): Promise<EmailDispatchResult> {
    const tpl = buildLoginOtpTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'LOGIN_OTP',
      idempotencyKey: params.idempotencyKey,
    });
  }

  // 3. Password reset & account recovery
  async sendPasswordResetEmail(
    to: string,
    params: { userName?: string; resetUrl: string; expiresMinutes?: number; ipAddress?: string; idempotencyKey?: string }
  ): Promise<EmailDispatchResult> {
    const tpl = buildPasswordResetTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'PASSWORD_RESET',
      idempotencyKey: params.idempotencyKey,
    });
  }

  // 4. Successful login alerts
  async sendLoginAlertEmail(
    to: string,
    params: { userName?: string; provider?: string; ipAddress?: string; timestamp?: string; idempotencyKey?: string }
  ): Promise<EmailDispatchResult> {
    const tpl = buildLoginAlertTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'LOGIN_ALERT',
      idempotencyKey: params.idempotencyKey,
    });
  }

  // 5. Verified Razorpay payment confirmations
  async sendRazorpayConfirmationEmail(
    to: string,
    params: {
      userName?: string;
      paymentId: string;
      orderId: string;
      amountINR: number;
      creditsAdded?: number;
      tierLabel?: string;
      itemType?: string;
      idempotencyKey?: string;
    }
  ): Promise<EmailDispatchResult> {
    const tpl = buildRazorpayConfirmationTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'RAZORPAY_PAYMENT',
      idempotencyKey: params.idempotencyKey || `rzp_pay_${params.paymentId}`,
    });
  }

  // 6. Subscription purchases, renewals, cancellations & failures
  async sendSubscriptionStatusEmail(
    to: string,
    params: {
      userName?: string;
      planName: string;
      status: 'PURCHASED' | 'RENEWED' | 'CANCELLED' | 'PAYMENT_FAILED' | 'SUSPENDED' | 'EXPIRED' | 'UPDATED';
      amount?: number;
      currency?: string;
      credits?: number;
      nextBillingDate?: string;
      reason?: string;
      idempotencyKey?: string;
    }
  ): Promise<EmailDispatchResult> {
    const tpl = buildSubscriptionStatusTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: `SUBSCRIPTION_${params.status}`,
      idempotencyKey: params.idempotencyKey,
    });
  }

  async sendActivationEmail(to: string, planName: string, tokens: number, idempotencyKey?: string) {
    await this.sendSubscriptionStatusEmail(to, {
      planName,
      status: 'PURCHASED',
      credits: tokens,
      idempotencyKey,
    });
  }

  async sendUpdateEmail(to: string, planName: string, idempotencyKey?: string) {
    await this.sendSubscriptionStatusEmail(to, { planName, status: 'UPDATED', idempotencyKey });
  }

  async sendCancellationEmail(to: string, endDate?: string, idempotencyKey?: string) {
    await this.sendSubscriptionStatusEmail(to, {
      planName: 'AlgoEdit Premium',
      status: 'CANCELLED',
      nextBillingDate: endDate,
      idempotencyKey,
    });
  }

  async sendSuspendedEmail(to: string, idempotencyKey?: string) {
    await this.sendSubscriptionStatusEmail(to, {
      planName: 'AlgoEdit Premium',
      status: 'SUSPENDED',
      idempotencyKey,
    });
  }

  async sendExpiredEmail(to: string, idempotencyKey?: string) {
    await this.sendSubscriptionStatusEmail(to, {
      planName: 'AlgoEdit Premium',
      status: 'EXPIRED',
      idempotencyKey,
    });
  }

  async sendPaymentReceiptEmail(to: string, transactionId: string, amount: number, currency: string) {
    if (currency.toUpperCase() === 'INR') {
      await this.sendRazorpayConfirmationEmail(to, {
        paymentId: transactionId,
        orderId: transactionId,
        amountINR: amount,
        idempotencyKey: `receipt_${transactionId}`,
      });
      return;
    }
    const tpl = buildSubscriptionStatusTemplate({
      planName: 'AlgoEdit Credits & Billing',
      status: 'RENEWED',
      amount,
      currency,
      reason: `Transaction ${transactionId}`,
      appUrl: this.getAppUrl(),
    });
    await this.sendTransactionalEmail({
      to,
      subject: `Payment Receipt (${amount.toFixed(2)} ${currency}) — AlgoEdit`,
      html: tpl.html,
      text: tpl.text,
      category: 'RECEIPT',
      idempotencyKey: `receipt_${transactionId}`,
    });
  }

  async sendRefundEmail(to: string, amount: number, currency: string, idempotencyKey?: string) {
    const tpl = buildSecurityNotificationTemplate({
      title: `Refund Processed (${amount.toFixed(2)} ${currency})`,
      summary: `A refund of ${amount.toFixed(2)} ${currency} has been processed to your original payment method. Funds typically appear within 5–7 business days.`,
      actionLabel: 'View Billing History',
      appUrl: this.getAppUrl(),
    });
    await this.sendTransactionalEmail({
      to,
      subject: `Refund Confirmed (${amount.toFixed(2)} ${currency}) — AlgoEdit`,
      html: tpl.html,
      text: tpl.text,
      category: 'REFUND',
      idempotencyKey,
    });
  }

  // 7. AI credit purchases & credit balance notifications
  async sendCreditBalanceNotificationEmail(
    to: string,
    params: {
      userName?: string;
      creditsDelta: number;
      newBalance: number;
      eventType: 'PURCHASE' | 'BONUS' | 'LOW_BALANCE' | 'EXHAUSTED' | 'ADJUSTMENT';
      reason?: string;
      idempotencyKey?: string;
    }
  ): Promise<EmailDispatchResult> {
    const tpl = buildCreditBalanceTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'CREDITS_NOTIFICATION',
      idempotencyKey: params.idempotencyKey,
    });
  }

  // 8. Creator marketplace purchases & sales notifications
  async sendMarketplaceOrderNotifications(params: {
    buyerEmail?: string;
    buyerName?: string;
    creatorEmail?: string;
    creatorName?: string;
    itemName: string;
    amount: number;
    currency?: string;
    transactionId: string;
  }): Promise<{ buyer?: EmailDispatchResult; creator?: EmailDispatchResult }> {
    const results: { buyer?: EmailDispatchResult; creator?: EmailDispatchResult } = {};

    if (params.buyerEmail && isValidEmailAddress(params.buyerEmail)) {
      const buyerTpl = buildMarketplaceOrderTemplate({
        recipientName: params.buyerName,
        role: 'BUYER',
        itemName: params.itemName,
        counterpartyName: params.creatorName,
        amount: params.amount,
        currency: params.currency,
        transactionId: params.transactionId,
        appUrl: this.getAppUrl(),
      });
      results.buyer = await this.sendTransactionalEmail({
        to: params.buyerEmail,
        subject: buyerTpl.subject,
        html: buyerTpl.html,
        text: buyerTpl.text,
        category: 'MARKETPLACE_PURCHASE',
        idempotencyKey: `mkt_buy_${params.transactionId}`,
      });
    }

    if (params.creatorEmail && isValidEmailAddress(params.creatorEmail)) {
      const creatorTpl = buildMarketplaceOrderTemplate({
        recipientName: params.creatorName,
        role: 'CREATOR',
        itemName: params.itemName,
        counterpartyName: params.buyerName,
        amount: params.amount,
        currency: params.currency,
        transactionId: params.transactionId,
        appUrl: this.getAppUrl(),
      });
      results.creator = await this.sendTransactionalEmail({
        to: params.creatorEmail,
        subject: creatorTpl.subject,
        html: creatorTpl.html,
        text: creatorTpl.text,
        category: 'MARKETPLACE_SALE',
        idempotencyKey: `mkt_sale_${params.transactionId}`,
      });
    }

    return results;
  }

  // 9. Creator earnings & payout status notifications
  async sendCreatorPayoutEmail(
    to: string,
    params: {
      creatorName?: string;
      payoutId: string;
      amount: number;
      currency?: string;
      status: 'INITIATED' | 'PROCESSING' | 'PAID' | 'FAILED';
      destinationLabel?: string;
      eta?: string;
      idempotencyKey?: string;
    }
  ): Promise<EmailDispatchResult> {
    const tpl = buildCreatorPayoutTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'CREATOR_PAYOUT',
      idempotencyKey: params.idempotencyKey || `payout_${params.payoutId}_${params.status}`,
    });
  }

  // 10. Team invitations & collaboration notifications
  async sendTeamInvitationEmail(
    to: string,
    params: {
      senderName: string;
      teamName: string;
      role: string;
      inviteCode: string;
      joinUrl?: string;
      idempotencyKey?: string;
    }
  ): Promise<EmailDispatchResult> {
    const tpl = buildTeamInvitationTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'TEAM_INVITATION',
      idempotencyKey: params.idempotencyKey || `team_inv_${params.inviteCode}`,
    });
  }

  // 11. Important account & security notifications
  async sendSecurityNotificationEmail(
    to: string,
    params: {
      userName?: string;
      title: string;
      summary: string;
      ipAddress?: string;
      actionLabel?: string;
      actionUrl?: string;
      idempotencyKey?: string;
    }
  ): Promise<EmailDispatchResult> {
    const tpl = buildSecurityNotificationTemplate({ ...params, appUrl: this.getAppUrl() });
    return this.sendTransactionalEmail({
      to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      category: 'SECURITY_NOTICE',
      idempotencyKey: params.idempotencyKey,
    });
  }

  // 12. Contact form & customer support notifications
  async sendSupportNotifications(params: {
    ticketId: string;
    fromName: string;
    fromEmail: string;
    subjectText: string;
    messageText: string;
  }): Promise<{ userConfirmation: EmailDispatchResult; supportAlert: EmailDispatchResult }> {
    const userTpl = buildSupportConfirmationTemplate({
      userName: params.fromName,
      ticketId: params.ticketId,
      subjectText: params.subjectText,
      messageText: params.messageText,
      appUrl: this.getAppUrl(),
    });
    const alertTpl = buildSupportInternalAlertTemplate({
      ticketId: params.ticketId,
      fromName: params.fromName,
      fromEmail: params.fromEmail,
      subjectText: params.subjectText,
      messageText: params.messageText,
      appUrl: this.getAppUrl(),
    });

    const [userConfirmation, supportAlert] = await Promise.all([
      this.sendTransactionalEmail({
        to: params.fromEmail,
        subject: userTpl.subject,
        html: userTpl.html,
        text: userTpl.text,
        category: 'SUPPORT_CONFIRMATION',
        idempotencyKey: `support_user_${params.ticketId}`,
      }),
      this.sendTransactionalEmail({
        to: SUPPORT_INBOX,
        subject: alertTpl.subject,
        html: alertTpl.html,
        text: alertTpl.text,
        category: 'SUPPORT_INBOX',
        replyTo: params.fromEmail,
        idempotencyKey: `support_inbox_${params.ticketId}`,
      }),
    ]);

    return { userConfirmation, supportAlert };
  }

  /**
   * Verifies Svix webhook signature used by Resend webhooks.
   */
  verifyResendWebhookSignature(
    rawBody: Buffer | string,
    headers: { svixId?: string; svixTimestamp?: string; svixSignature?: string },
    secret?: string
  ): boolean {
    const webhookSecret = secret || process.env.RESEND_WEBHOOK_SECRET || config.resend.webhookSecret || '';
    if (!webhookSecret) return false;
    if (!headers.svixId || !headers.svixTimestamp || !headers.svixSignature) return false;

    const tsSeconds = Number(headers.svixTimestamp);
    if (!Number.isFinite(tsSeconds)) return false;
    const driftSeconds = Math.abs(Math.floor(Date.now() / 1000) - tsSeconds);
    if (driftSeconds > 300) return false;

    const secretBytes = Buffer.from(
      webhookSecret.startsWith('whsec_') ? webhookSecret.slice(6) : webhookSecret,
      'base64'
    );
    const bodyString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    const signedPayload = `${headers.svixId}.${headers.svixTimestamp}.${bodyString}`;
    const expectedSig = crypto.createHmac('sha256', secretBytes).update(signedPayload).digest('base64');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    const candidateSignatures = headers.svixSignature.split(/\s+/).filter(Boolean);
    for (const entry of candidateSignatures) {
      const [version, sigValue] = entry.split(',');
      if (version !== 'v1' || !sigValue) continue;
      const candidateBuf = Buffer.from(sigValue, 'utf8');
      if (candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Processes verified Resend delivery, bounce, and complaint webhooks safely with deduplication.
   */
  async processResendWebhookEvent(event: any, svixId?: string): Promise<{ processed: boolean; duplicate?: boolean; type: string }> {
    const eventType = String(event?.type || 'unknown');
    const emailId = String(event?.data?.email_id || '');
    const dedupeKey = svixId || `${eventType}:${emailId}`;

    if (dedupeKey && processedWebhookEvents.has(dedupeKey)) {
      return { processed: true, duplicate: true, type: eventType };
    }
    if (dedupeKey) processedWebhookEvents.add(dedupeKey);

    const recipients: string[] = Array.isArray(event?.data?.to)
      ? event.data.to.map((addr: unknown) => normalizeEmailAddress(String(addr))).filter(isValidEmailAddress)
      : [];

    const statusMap: Record<string, string> = {
      'email.sent': 'SENT',
      'email.delivered': 'DELIVERED',
      'email.delivery_delayed': 'DELAYED',
      'email.bounced': 'BOUNCED',
      'email.complained': 'COMPLAINED',
    };
    const nextStatus = statusMap[eventType] || eventType.toUpperCase();

    if (emailId && canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection('sent_emails').doc(emailId).set(
            {
              status: nextStatus,
              lastWebhookEvent: eventType,
              webhookUpdatedAt: new Date().toISOString(),
            },
            { merge: true }
          ),
          1500
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }

    if (eventType === 'email.bounced' || eventType === 'email.complained') {
      const reason = eventType === 'email.bounced' ? 'hard_bounce' : 'spam_complaint';
      const now = new Date().toISOString();
      for (const addr of recipients) {
        suppressedRecipients.set(addr, { reason, updatedAt: now });
        if (canUseFirestoreAdmin()) {
          try {
            await withFirestoreTimeout(
              adminDb.collection('email_suppressions').doc(addr).set({ email: addr, reason, updatedAt: now, emailId }),
              1200
            );
          } catch (err) {
            markFirestoreAdminError(err);
          }
        }
      }
    }

    if (canUseFirestoreAdmin()) {
      try {
        const logId = sanitizeResendTagValue(dedupeKey || `wh_${Date.now()}`);
        await withFirestoreTimeout(
          adminDb.collection('email_webhook_events').doc(logId).set({
            id: logId,
            type: eventType,
            emailId,
            recipients,
            receivedAt: new Date().toISOString(),
          }),
          1200
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }

    return { processed: true, type: eventType };
  }
}

export const emailService = new EmailService();
