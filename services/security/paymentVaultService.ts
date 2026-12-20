import crypto from 'crypto';
import { adminDb } from '../firebaseAdmin';
import { canUseFirestoreAdmin, syncFirestoreAsync, withFirestoreTimeout } from '../firestoreHealth';
import { redisGet, redisLpush, redisLrange, redisLtrim, redisSet } from '../../lib/redis';
import { config } from '../config';
import { logger, LogCategory } from './logger';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

const VAULT_MASTER_KEY = process.env.PAYMENT_VAULT_SECRET || 'algoedit_pci_aes256_gcm_master_vault_key_2026_prod!';
const CIPHER_KEY = crypto.createHash('sha256').update(VAULT_MASTER_KEY).digest();

const memoryVault = new Map<string, VaultedCardData[]>();
const memoryMandates = new Map<string, PaymentMandate>();
const memoryTransactions = new Map<string, any[]>();

export interface VaultedCardData {
  id: string;
  userId: string;
  gateway: 'stripe' | 'razorpay';
  cardholderName: string;
  cardBrand: 'visa' | 'mastercard' | 'amex' | 'rupay' | 'discover' | 'jcb' | 'generic';
  maskedNumber: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
  billingPostalCode?: string;
  billingCountry?: string;
  encryptedPayload: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMandate {
  userId: string;
  autoDeductEnabled: boolean;
  preferredPaymentMethodId: string | null;
  monthlyBudgetLimitUSD: number;
  deductTrigger: 'on_plan_renewal' | 'on_low_token_balance' | 'scheduled_monthly';
  consentTimestamp: string | null;
  consentIpAddress: string | null;
  lastDeductTimestamp?: string;
  totalDeductedThisMonthUSD: number;
  updatedAt: string;
}

export interface DeductionResult {
  success: boolean;
  transactionId?: string;
  amountUSD: number;
  reason?: string;
  status:
    | 'COMMITTED'
    | 'REJECTED_CONSENT_DISABLED'
    | 'REJECTED_BUDGET_EXCEEDED'
    | 'REJECTED_CARD_EXPIRED'
    | 'REJECTED_NO_METHOD'
    | 'REJECTED_GATEWAY_REQUIRES_HOSTED_SETUP';
  maskedCard?: string;
  cardBrand?: string;
  timestamp: string;
  auditSignature: string;
}

export function encryptPaymentPayload(rawTokenJson: object): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, CIPHER_KEY, iv);

  const text = JSON.stringify(rawTokenJson);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

export function decryptPaymentPayload(encryptedBundle: string): any {
  const parts = encryptedBundle.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payment payload format');
  }

  const [ivHex, authTagHex, cipherHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, CIPHER_KEY, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(cipherHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return JSON.parse(decrypted);
}

function normalizeBrand(raw?: string): VaultedCardData['cardBrand'] {
  const val = String(raw || '').toLowerCase();
  if (val === 'visa' || val === 'mastercard' || val === 'amex' || val === 'rupay' || val === 'discover' || val === 'jcb') {
    return val;
  }
  return 'generic';
}

export class PaymentVaultService {
  /**
   * Store ONLY tokenized provider metadata & masked last-4 digits.
   * Rejects raw card numbers or CVVs to guarantee PCI-DSS compliance.
   */
  static async vaultPaymentMethod(
    userId: string,
    tokenDetails: {
      cardNumber?: string;
      cvv?: string;
      last4: string;
      cardBrand?: string;
      cardholderName: string;
      expMonth: number;
      expYear: number;
      gateway?: 'stripe' | 'razorpay';
      providerToken?: string;
      customerId?: string;
      billingPostalCode?: string;
      billingCountry?: string;
      isDefault?: boolean;
    }
  ): Promise<Omit<VaultedCardData, 'encryptedPayload'>> {
    if (tokenDetails.cardNumber || tokenDetails.cvv) {
      const err: any = new Error(
        'PCI-DSS Policy Violation: Raw card numbers and CVVs must never be transmitted to AlgoEdit servers. Use Stripe Checkout or Razorpay Checkout tokenization.'
      );
      err.statusCode = 400;
      err.code = 'PCI_RAW_CARD_DATA_REJECTED';
      throw err;
    }

    const cleanLast4 = String(tokenDetails.last4 || '').replace(/\D/g, '');
    if (cleanLast4.length !== 4) {
      const err: any = new Error('A valid 4-digit masked last4 identifier is required.');
      err.statusCode = 400;
      err.code = 'INVALID_LAST4';
      throw err;
    }

    const expMonth = Number(tokenDetails.expMonth);
    const expYear = Number(tokenDetails.expYear);
    if (!Number.isInteger(expMonth) || expMonth < 1 || expMonth > 12 || !Number.isInteger(expYear)) {
      const err: any = new Error('Invalid card expiration month or year.');
      err.statusCode = 400;
      err.code = 'INVALID_EXPIRY';
      throw err;
    }

    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
      const err: any = new Error('Card expiration date has already passed.');
      err.statusCode = 400;
      err.code = 'CARD_EXPIRED';
      throw err;
    }

    const gateway: 'stripe' | 'razorpay' = tokenDetails.gateway === 'stripe' ? 'stripe' : 'razorpay';
    const cardBrand = normalizeBrand(tokenDetails.cardBrand);
    const maskedNumber = `•••• •••• •••• ${cleanLast4}`;
    const methodId = `pm_tok_${crypto.randomBytes(8).toString('hex')}`;
    const nowIso = new Date().toISOString();

    const encryptedPayload = encryptPaymentPayload({
      gateway,
      providerToken: tokenDetails.providerToken ? String(tokenDetails.providerToken).slice(0, 128) : null,
      customerId: tokenDetails.customerId ? String(tokenDetails.customerId).slice(0, 128) : null,
      last4: cleanLast4,
      expMonth,
      expYear,
      vaultedAt: nowIso,
    });

    const vaultedRecord: VaultedCardData = {
      id: methodId,
      userId,
      gateway,
      cardholderName: String(tokenDetails.cardholderName || '').trim().slice(0, 100),
      cardBrand,
      maskedNumber,
      last4: cleanLast4,
      expMonth,
      expYear,
      isDefault: tokenDetails.isDefault ?? true,
      billingPostalCode: tokenDetails.billingPostalCode ? String(tokenDetails.billingPostalCode).slice(0, 16) : '',
      billingCountry: tokenDetails.billingCountry ? String(tokenDetails.billingCountry).slice(0, 64) : 'IN',
      encryptedPayload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const existing = await this.listFullVaultedRecords(userId);
    if (vaultedRecord.isDefault) {
      existing.forEach((m) => {
        m.isDefault = false;
      });
    }
    const updatedList = [vaultedRecord, ...existing].slice(0, 10);
    memoryVault.set(userId, updatedList);
    await redisSet(`payment:vault:${userId}`, updatedList, 60 * 60 * 24 * 365);

    if (adminDb && canUseFirestoreAdmin()) {
      syncFirestoreAsync(() =>
        adminDb.collection('users').doc(userId).collection('payment_vault').doc(methodId).set(vaultedRecord)
      );
    }

    logger.info({
      category: LogCategory.PAYMENT,
      event: 'Tokenized payment method metadata stored (zero PAN/CVV)',
      userId,
      metadata: { methodId, gateway, cardBrand, last4: cleanLast4 },
    });

    const { encryptedPayload: _, ...safeReturn } = vaultedRecord;
    return safeReturn;
  }

  private static async listFullVaultedRecords(userId: string): Promise<VaultedCardData[]> {
    const redisRecords = await redisGet<VaultedCardData[]>(`payment:vault:${userId}`);
    if (Array.isArray(redisRecords)) {
      memoryVault.set(userId, redisRecords);
      return redisRecords;
    }

    if (adminDb && canUseFirestoreAdmin()) {
      try {
        const snapshot = await withFirestoreTimeout(
          adminDb.collection('users').doc(userId).collection('payment_vault').get(),
          1500
        );
        if (!snapshot.empty) {
          const loaded = snapshot.docs.map((d) => d.data() as VaultedCardData);
          memoryVault.set(userId, loaded);
          await redisSet(`payment:vault:${userId}`, loaded, 60 * 60 * 24 * 365);
          return loaded;
        }
      } catch {
        // Fallback cleanly
      }
    }

    return memoryVault.get(userId) || [];
  }

  static async listVaultedMethods(userId: string): Promise<Omit<VaultedCardData, 'encryptedPayload'>[]> {
    const records = await this.listFullVaultedRecords(userId);
    return records.map(({ encryptedPayload, ...safe }) => safe);
  }

  static async deleteVaultedMethod(userId: string, methodId: string): Promise<boolean> {
    const existing = await this.listFullVaultedRecords(userId);
    const filtered = existing.filter((m) => m.id !== methodId);
    memoryVault.set(userId, filtered);
    await redisSet(`payment:vault:${userId}`, filtered, 60 * 60 * 24 * 365);

    if (adminDb && canUseFirestoreAdmin()) {
      syncFirestoreAsync(() =>
        adminDb.collection('users').doc(userId).collection('payment_vault').doc(methodId).delete()
      );
    }

    logger.info({
      category: LogCategory.PAYMENT,
      event: 'Tokenized payment method removed',
      userId,
      metadata: { methodId },
    });
    return true;
  }

  static async setPaymentMandate(
    userId: string,
    mandateData: {
      autoDeductEnabled: boolean;
      preferredPaymentMethodId?: string | null;
      monthlyBudgetLimitUSD?: number;
      deductTrigger?: 'on_plan_renewal' | 'on_low_token_balance' | 'scheduled_monthly';
      clientIp?: string;
    }
  ): Promise<PaymentMandate> {
    const existing = await this.getPaymentMandate(userId);
    const nowIso = new Date().toISOString();

    const mandate: PaymentMandate = {
      userId,
      autoDeductEnabled: mandateData.autoDeductEnabled,
      preferredPaymentMethodId: mandateData.preferredPaymentMethodId ?? null,
      monthlyBudgetLimitUSD: mandateData.monthlyBudgetLimitUSD ?? existing.monthlyBudgetLimitUSD ?? 100.0,
      deductTrigger: mandateData.deductTrigger ?? existing.deductTrigger ?? 'on_plan_renewal',
      consentTimestamp: mandateData.autoDeductEnabled ? nowIso : null,
      consentIpAddress: mandateData.clientIp || null,
      lastDeductTimestamp: existing.lastDeductTimestamp,
      totalDeductedThisMonthUSD: existing.totalDeductedThisMonthUSD || 0,
      updatedAt: nowIso,
    };

    memoryMandates.set(userId, mandate);
    await redisSet(`payment:mandate:${userId}`, mandate, 60 * 60 * 24 * 365);

    if (adminDb && canUseFirestoreAdmin()) {
      syncFirestoreAsync(() =>
        adminDb.collection('users').doc(userId).collection('payment_mandates').doc('active_mandate').set(mandate, { merge: true })
      );
    }

    logger.info({
      category: LogCategory.PAYMENT,
      event: `User Payment Mandate updated: Auto-Deduct ${mandate.autoDeductEnabled ? 'ENABLED' : 'DISABLED'}`,
      userId,
      metadata: { autoDeductEnabled: mandate.autoDeductEnabled, budgetLimit: mandate.monthlyBudgetLimitUSD },
    });

    return mandate;
  }

  static async getPaymentMandate(userId: string): Promise<PaymentMandate> {
    const defaultMandate: PaymentMandate = {
      userId,
      autoDeductEnabled: false,
      preferredPaymentMethodId: null,
      monthlyBudgetLimitUSD: 100.0,
      deductTrigger: 'on_plan_renewal',
      consentTimestamp: null,
      consentIpAddress: null,
      totalDeductedThisMonthUSD: 0,
      updatedAt: new Date().toISOString(),
    };

    const redisMandate = await redisGet<PaymentMandate>(`payment:mandate:${userId}`);
    if (redisMandate) {
      memoryMandates.set(userId, redisMandate);
      return { ...defaultMandate, ...redisMandate };
    }

    if (adminDb && canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(
          adminDb.collection('users').doc(userId).collection('payment_mandates').doc('active_mandate').get(),
          1500
        );
        if (snap.exists) {
          const loaded = { ...defaultMandate, ...(snap.data() as PaymentMandate) };
          memoryMandates.set(userId, loaded);
          await redisSet(`payment:mandate:${userId}`, loaded, 60 * 60 * 24 * 365);
          return loaded;
        }
      } catch {
        // Non-fatal
      }
    }

    return memoryMandates.get(userId) || defaultMandate;
  }

  /**
   * Enforces consent, budget, expiry, and requires an actual authorized Stripe/Razorpay token.
   * Never creates synthetic/mock transaction approvals.
   */
  static async executeAutoDeduction(
    userId: string,
    amountUSD: number,
    purpose: string = 'Monthly Plan Renewal'
  ): Promise<DeductionResult> {
    const nowIso = new Date().toISOString();
    const mandate = await this.getPaymentMandate(userId);

    if (!mandate.autoDeductEnabled) {
      return {
        success: false,
        amountUSD,
        status: 'REJECTED_CONSENT_DISABLED',
        reason: 'Automatic deduction rejected: Auto-deduct consent is disabled in user payment preferences.',
        timestamp: nowIso,
        auditSignature: crypto.createHash('sha256').update(`REJECTED_CONSENT:${userId}:${amountUSD}:${nowIso}`).digest('hex'),
      };
    }

    if (mandate.totalDeductedThisMonthUSD + amountUSD > mandate.monthlyBudgetLimitUSD) {
      return {
        success: false,
        amountUSD,
        status: 'REJECTED_BUDGET_EXCEEDED',
        reason: `Auto-deduct exceeds monthly safety limit of $${mandate.monthlyBudgetLimitUSD.toFixed(2)} USD.`,
        timestamp: nowIso,
        auditSignature: crypto.createHash('sha256').update(`REJECTED_BUDGET:${userId}:${amountUSD}:${nowIso}`).digest('hex'),
      };
    }

    const methods = await this.listFullVaultedRecords(userId);
    if (methods.length === 0) {
      return {
        success: false,
        amountUSD,
        status: 'REJECTED_NO_METHOD',
        reason: 'No tokenized payment method saved for automated billing.',
        timestamp: nowIso,
        auditSignature: crypto.createHash('sha256').update(`REJECTED_NO_METHOD:${userId}:${amountUSD}:${nowIso}`).digest('hex'),
      };
    }

    const chosenMethod =
      methods.find((m) => m.id === mandate.preferredPaymentMethodId) ||
      methods.find((m) => m.isDefault) ||
      methods[0];

    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    if (chosenMethod.expYear < currentYear || (chosenMethod.expYear === currentYear && chosenMethod.expMonth < currentMonth)) {
      return {
        success: false,
        amountUSD,
        status: 'REJECTED_CARD_EXPIRED',
        reason: `Saved payment method ${chosenMethod.maskedNumber} has expired.`,
        timestamp: nowIso,
        auditSignature: crypto.createHash('sha256').update(`REJECTED_EXPIRED:${userId}:${amountUSD}:${nowIso}`).digest('hex'),
      };
    }

    let decryptedToken: { gateway?: string; providerToken?: string | null; customerId?: string | null } = {};
    try {
      decryptedToken = decryptPaymentPayload(chosenMethod.encryptedPayload);
    } catch {
      decryptedToken = {};
    }

    // Attempt real off-session Stripe PaymentIntent only if both STRIPE_SECRET_KEY and valid Stripe token exist
    if (
      decryptedToken.gateway === 'stripe' &&
      decryptedToken.providerToken &&
      decryptedToken.customerId &&
      config.stripe.apiKey
    ) {
      const formBody = new URLSearchParams({
        amount: String(Math.max(50, Math.round(amountUSD * 100))),
        currency: 'usd',
        customer: decryptedToken.customerId,
        payment_method: decryptedToken.providerToken,
        off_session: 'true',
        confirm: 'true',
        description: purpose,
      });

      const stripeRes = await fetch('https://api.stripe.com/v1/payment_intents', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.stripe.apiKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });
      const stripeData = (await stripeRes.json()) as any;
      if (!stripeRes.ok || stripeData.status !== 'succeeded') {
        return {
          success: false,
          amountUSD,
          status: 'REJECTED_GATEWAY_REQUIRES_HOSTED_SETUP',
          reason: stripeData?.error?.message || 'Stripe off-session authorization failed.',
          maskedCard: chosenMethod.maskedNumber,
          cardBrand: chosenMethod.cardBrand,
          timestamp: nowIso,
          auditSignature: crypto.createHash('sha256').update(`REJECTED_STRIPE:${userId}:${amountUSD}:${nowIso}`).digest('hex'),
        };
      }

      const transactionId = String(stripeData.id);
      const auditSignature = crypto
        .createHash('sha256')
        .update(`${transactionId}:${userId}:${amountUSD}:${chosenMethod.id}:${nowIso}`)
        .digest('hex');

      const txRecord = {
        id: transactionId,
        userId,
        amountUSD,
        status: 'SUCCESS',
        methodId: chosenMethod.id,
        maskedCard: chosenMethod.maskedNumber,
        cardBrand: chosenMethod.cardBrand,
        purpose,
        autoDeducted: true,
        auditSignature,
        createdAt: nowIso,
      };

      mandate.totalDeductedThisMonthUSD += amountUSD;
      mandate.lastDeductTimestamp = nowIso;
      memoryMandates.set(userId, mandate);
      await redisSet(`payment:mandate:${userId}`, mandate, 60 * 60 * 24 * 365);

      await redisLpush(`payment:transactions:${userId}`, txRecord);
      await redisLtrim(`payment:transactions:${userId}`, 0, 99);
      const userTxs = memoryTransactions.get(userId) || [];
      userTxs.unshift(txRecord);
      memoryTransactions.set(userId, userTxs);

      return {
        success: true,
        transactionId,
        amountUSD,
        status: 'COMMITTED',
        maskedCard: chosenMethod.maskedNumber,
        cardBrand: chosenMethod.cardBrand,
        timestamp: nowIso,
        auditSignature,
      };
    }

    // Honest rejection when no off-session processor mandate token is registered
    return {
      success: false,
      amountUSD,
      status: 'REJECTED_GATEWAY_REQUIRES_HOSTED_SETUP',
      reason:
        'Live charge blocked: No verified gateway off-session token (Stripe SetupIntent or Razorpay e-Mandate) is active for this card. Complete hosted checkout to register a live recurring mandate.',
      maskedCard: chosenMethod.maskedNumber,
      cardBrand: chosenMethod.cardBrand,
      timestamp: nowIso,
      auditSignature: crypto.createHash('sha256').update(`REQUIRES_HOSTED_SETUP:${userId}:${amountUSD}:${nowIso}`).digest('hex'),
    };
  }

  static async listTransactions(userId: string): Promise<any[]> {
    const redisTxs = await redisLrange<any>(`payment:transactions:${userId}`, 0, 99);
    if (redisTxs.length > 0) {
      memoryTransactions.set(userId, redisTxs);
      return redisTxs;
    }

    if (adminDb && canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(
          adminDb.collection('users').doc(userId).collection('billing_transactions').get(),
          1500
        );
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data());
          const sorted = list.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          memoryTransactions.set(userId, sorted);
          return sorted;
        }
      } catch {
        // Fallback cleanly
      }
    }

    return memoryTransactions.get(userId) || [];
  }
}
