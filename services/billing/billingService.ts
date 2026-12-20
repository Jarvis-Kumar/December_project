import Stripe from 'stripe';
import { UserTier } from '../orchestrationConfig';
import { apiProviderRegistry } from '../apiProviderRegistry';
import { storageQuotaService } from '../storage/storageQuotaService';
import { adminDb } from '../firebaseAdmin';
import { canUseFirestoreAdmin, withFirestoreTimeout } from '../firestoreHealth';
import { emailService, isValidEmailAddress } from './emailService';
import { creditLedgerService } from './creditLedgerService';

export class BillingService {
  private _stripe: Stripe | null = null;
  private _stripeKeySignature = '';

  private get stripe(): Stripe {
    const apiKey = apiProviderRegistry.requireProvider('stripe', 'apiKey');
    if (!this._stripe || this._stripeKeySignature !== apiKey) {
      this._stripeKeySignature = apiKey;
      this._stripe = new Stripe(apiKey);
    }
    return this._stripe;
  }

  /**
   * Create a checkout session for a subscription or token pack.
   */
  async createCheckoutSession(
    userId: string,
    email: string,
    priceId?: string,
    successUrl?: string,
    cancelUrl?: string,
    options?: {
      amount?: number;
      currency?: string;
      planName?: string;
      tokens?: number;
      isSubscription?: boolean;
    }
  ) {
    const host = process.env.APP_URL || '';
    const finalSuccess = successUrl || `${host}/?billing=success&session_id={CHECKOUT_SESSION_ID}`;
    const finalCancel = cancelUrl || `${host}/?billing=cancelled`;

    const lineItems: any[] = [];
    if (priceId && priceId.startsWith('price_')) {
      lineItems.push({ price: priceId, quantity: 1 });
    } else {
      const unitAmount = Math.max(100, Math.round((options?.amount || 29) * 100));
      const productData: any = {
        name: options?.planName || 'AlgoEdit AI Studio Membership',
      };
      if (options?.tokens) {
        productData.description = `${options.tokens.toLocaleString()} Computing Tokens Allocation`;
      }

      lineItems.push({
        price_data: {
          currency: (options?.currency || 'usd').toLowerCase(),
          product_data: productData,
          unit_amount: unitAmount,
        },
        quantity: 1,
      });
    }

    const session = await this.stripe.checkout.sessions.create({
      customer_email: email,
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: options?.isSubscription ? 'subscription' : 'payment',
      success_url: finalSuccess,
      cancel_url: finalCancel,
      metadata: {
        userId,
        planName: options?.planName || '',
        tokens: String(options?.tokens || ''),
      }
    });

    return session;
  }

  /**
   * Handle Stripe Webhooks with mandatory signature verification.
   */
  async handleWebhook(payload: any, sig: string, webhookSecret: string) {
    if (!webhookSecret) {
      throw new Error('STRIPE_WEBHOOK_SECRET is not configured.');
    }
    if (!sig) {
      throw new Error('Missing stripe-signature header.');
    }

    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(payload, sig, webhookSecret);
    } catch (err: any) {
      throw new Error(`Webhook Error: ${err.message}`);
    }

    switch (event.type) {
      case 'checkout.session.completed':
        await this.onSubscriptionSuccess(event.data.object as Stripe.Checkout.Session);
        break;
      case 'customer.subscription.deleted':
        await this.onSubscriptionCancelled(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.payment_failed':
        await this.onPaymentFailed(event.data.object as Stripe.Invoice);
        break;
    }

    return { received: true };
  }

  private async resolveUserEmail(userId?: string, fallbackEmail?: string | null): Promise<{ email: string; name?: string } | null> {
    if (fallbackEmail && isValidEmailAddress(fallbackEmail)) {
      return { email: fallbackEmail.trim() };
    }
    if (userId) {
      const profile = await creditLedgerService.getProfile(userId);
      if (profile?.email && isValidEmailAddress(profile.email)) {
        return { email: profile.email, name: profile.name };
      }
      if (canUseFirestoreAdmin()) {
        try {
          const snap = await withFirestoreTimeout(adminDb.collection('users').doc(userId).get(), 1200);
          const data = snap.data() || {};
          if (typeof data.email === 'string' && isValidEmailAddress(data.email)) {
            return {
              email: data.email.trim(),
              name: typeof data.displayName === 'string' ? data.displayName : typeof data.name === 'string' ? data.name : undefined,
            };
          }
        } catch {
          // Best-effort lookup
        }
      }
    }
    return null;
  }

  private async onSubscriptionSuccess(session: Stripe.Checkout.Session) {
    const userId = session.metadata?.userId;
    const customerId = session.customer as string;
    console.log(`[Billing] Subscription/payment success for user ${userId}, Customer: ${customerId}`);

    let plan: 'Pro' | 'Creator' | 'Business' = 'Pro';
    const rawPlan = String(session.metadata?.planName || '').toLowerCase();
    if (rawPlan.includes('creator')) plan = 'Creator';
    else if (rawPlan.includes('business') || rawPlan.includes('enterprise') || rawPlan.includes('scale')) plan = 'Business';

    const creditsToAdd = Math.max(0, Number(session.metadata?.tokens || 0));

    if (userId) {
      await storageQuotaService.updatePlanTier(userId, plan);
      if (creditsToAdd > 0) {
        await creditLedgerService.creditAccount({
          uid: userId,
          amount: creditsToAdd,
          type: session.mode === 'subscription' ? 'SUBSCRIPTION' : 'PURCHASE',
          reason: `Stripe checkout ${session.id} (${session.metadata?.planName || plan})`,
          referenceId: session.id,
          planName: plan,
        });
      }
    }

    const recipient = await this.resolveUserEmail(
      userId,
      session.customer_details?.email || session.customer_email || undefined
    );
    if (recipient) {
      const amount = typeof session.amount_total === 'number' ? session.amount_total / 100 : undefined;
      await emailService.sendSubscriptionStatusEmail(recipient.email, {
        userName: recipient.name,
        planName: session.metadata?.planName || `AlgoEdit ${plan}`,
        status: 'PURCHASED',
        amount,
        currency: (session.currency || 'usd').toUpperCase(),
        credits: creditsToAdd || undefined,
        idempotencyKey: `stripe_sub_ok_${session.id}`,
      });
    }
  }

  private async onSubscriptionCancelled(subscription: Stripe.Subscription) {
    const customerId = subscription.customer as string;
    console.log(`[Billing] Subscription cancelled for customer ${customerId}`);
    
    // Attempt to downgrade associated user to Free if resolved
    const userId = subscription.metadata?.userId;
    if (userId) {
      await storageQuotaService.updatePlanTier(userId, 'Free');
    }

    const recipient = await this.resolveUserEmail(userId);
    if (recipient) {
      await emailService.sendSubscriptionStatusEmail(recipient.email, {
        userName: recipient.name,
        planName: subscription.metadata?.planName || 'AlgoEdit Subscription',
        status: 'CANCELLED',
        idempotencyKey: `stripe_sub_cancel_${subscription.id}`,
      });
    }
  }

  private async onPaymentFailed(invoice: Stripe.Invoice) {
    const customerId = invoice.customer as string;
    console.log(`[Billing] Payment failed for customer ${customerId}. Entering grace period.`);
    const userId = typeof invoice.parent?.subscription_details?.metadata?.userId === 'string'
      ? invoice.parent.subscription_details.metadata.userId
      : undefined;
    const recipient = await this.resolveUserEmail(userId, invoice.customer_email);
    if (recipient) {
      const amount = typeof invoice.amount_due === 'number' ? invoice.amount_due / 100 : undefined;
      await emailService.sendSubscriptionStatusEmail(recipient.email, {
        userName: recipient.name,
        planName: 'AlgoEdit Subscription',
        status: 'PAYMENT_FAILED',
        amount,
        currency: (invoice.currency || 'usd').toUpperCase(),
        reason: 'Invoice charge failed. Please update your payment method to avoid service interruption.',
        idempotencyKey: `stripe_inv_fail_${invoice.id}`,
      });
    }
  }

  /**
   * Middleware for feature gating.
   */
  static gateByTier(requiredTier: UserTier) {
    return (req: any, res: any, next: any) => {
      const user = req.user; // Assumes auth middleware populated this
      if (!user) return res.status(401).json({ error: 'Unauthorized' });

      const tierPriority = { [UserTier.FREE]: 0, [UserTier.PRO]: 1, [UserTier.ENTERPRISE]: 2 };
      if (tierPriority[user.tier as UserTier] < tierPriority[requiredTier]) {
        return res.status(403).json({ 
          error: 'Upgrade Required', 
          message: `This feature requires ${requiredTier} tier.` 
        });
      }
      next();
    };
  }
}

export const billingService = new BillingService();
