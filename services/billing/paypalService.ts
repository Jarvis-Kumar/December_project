import { config } from '../config';
import { apiProviderRegistry } from '../apiProviderRegistry';
import { adminDb } from '../firebaseAdmin';
import { canUseFirestoreAdmin, markFirestoreAdminError, withFirestoreTimeout } from '../firestoreHealth';
import { emailService } from './emailService';
import { creditLedgerService } from './creditLedgerService';
import { storageQuotaService } from '../storage/storageQuotaService';
import { redisGet, redisSetNx } from '../../lib/redis';
import {
  CREDIT_TIER_SPECS,
  calculateCreditPrice,
  mapPackIdToTierId,
} from '../creditPricingEngine';

export interface PayPalAccessTokenResponse {
  access_token: string;
  expires_in: number;
}

export interface PayPalOrderResponse {
  id: string;
  status: string;
  links: Array<{ href: string; rel: string; method: string }>;
}

export interface PayPalSubscriptionResponse {
  id: string;
  status: string;
  links: Array<{ href: string; rel: string; method: string }>;
}

export class PayPalService {
  private getAuthHeader(): string {
    const cfg = apiProviderRegistry.requireProviderConfig('paypal');
    const clientId = cfg.clientId || config.paypal.clientId;
    const clientSecret = cfg.clientSecret || config.paypal.clientSecret;
    if (!clientId || !clientSecret) {
      throw new Error('PayPal Client ID or Client Secret is not configured. Please set them in your environment variables.');
    }
    return 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  }

  /**
   * Safe Logger that redacts all PII and sensitive parameters.
   */
  private log(message: string, isError = false, meta?: any) {
    const safeMeta = meta ? JSON.parse(JSON.stringify(meta)) : {};
    const redactKeys = ['token', 'access_token', 'client_secret', 'secret', 'password', 'email', 'name', 'number'];
    const sanitize = (obj: any) => {
      for (const k in obj) {
        if (typeof obj[k] === 'object' && obj[k] !== null) {
          sanitize(obj[k]);
        } else if (redactKeys.some(r => k.toLowerCase().includes(r))) {
          obj[k] = '[REDACTED_SECURE]';
        }
      }
    };
    sanitize(safeMeta);

    if (isError) {
      console.error(`[PayPal Admin SDK] ${message}`, safeMeta);
    } else {
      console.log(`[PayPal Admin SDK] ${message}`, safeMeta);
    }
  }

  /**
   * Obtains an access token from PayPal OAuth endpoints.
   */
  async getAccessToken(): Promise<string> {
    const auth = this.getAuthHeader();
    const start = Date.now();
    const response = await fetch(`${config.paypal.apiUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        'Authorization': auth,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });

    if (!response.ok) {
      const errorData = await response.text();
      apiProviderRegistry.recordFailure('paypal', `PayPal OAuth ${response.status}`, Date.now() - start);
      this.log('Failed to fetch access token', true, { status: response.status, error: errorData });
      throw new Error(`PayPal authentication failed: ${response.statusText}`);
    }

    apiProviderRegistry.recordSuccess('paypal', Date.now() - start);
    const data = await response.json() as PayPalAccessTokenResponse;
    return data.access_token;
  }

  /**
   * Maps a packId to its corresponding token and price configuration using the exact per-credit pricing engine.
   */
  getPackDetails(
    packId: 'pro' | 'lite' | 'scale' | 'basic_pack' | 'advanced_pack' | 'premium_pack',
    currency: 'INR' | 'USD',
    customTokensCount?: number
  ) {
    if (packId === 'lite') {
      const quote = calculateCreditPrice('pro', customTokensCount ?? 500);
      return {
        price: currency === 'INR' ? quote.inrRounded : quote.usdRounded,
        tokens: quote.credits,
      };
    }

    const tierId = mapPackIdToTierId(packId);
    const spec = CREDIT_TIER_SPECS[tierId];
    const quote = calculateCreditPrice(tierId, customTokensCount ?? spec.minCredits);

    return {
      price: currency === 'INR' ? quote.inrRounded : quote.usdRounded,
      tokens: quote.credits,
    };
  }

  /**
   * Maps a subscription planId to its base credit package price and tier names.
   * - Pro: 500 credits ($13.00 USD | $0.026000/credit | ₹2.450383/credit)
   * - Creator+: 3,000 credits ($65.00 USD | $0.021667/credit | ₹2.041986/credit)
   * - Studio Scale: 9,000 credits ($170.00 USD | $0.018889/credit | ₹1.780193/credit)
   * - Business: Negotiated via custom deal inquiry (algoeditofficial@gmail.com).
   */
  getSubscriptionDetails(planId: 'pro' | 'lite' | 'free' | 'creator' | 'scale' | 'business', currency: 'INR' | 'USD') {
    const proQuote = calculateCreditPrice('pro', 500);
    const creatorQuote = calculateCreditPrice('creator', 3000);
    const scaleQuote = calculateCreditPrice('scale', 9000);

    const subs = {
      INR: {
        pro: { price: proQuote.inrRounded, tier: 'Pro' as const, tokens: proQuote.credits },
        lite: { price: proQuote.inrRounded, tier: 'Pro' as const, tokens: proQuote.credits },
        free: { price: 0, tier: 'Free' as const, tokens: 200 },
        creator: { price: creatorQuote.inrRounded, tier: 'Creator+' as const, tokens: creatorQuote.credits },
        scale: { price: scaleQuote.inrRounded, tier: 'Studio Scale' as const, tokens: scaleQuote.credits },
        business: { price: 0, tier: 'Business' as const, tokens: 0 },
      },
      USD: {
        pro: { price: proQuote.usdRounded, tier: 'Pro' as const, tokens: proQuote.credits },
        lite: { price: proQuote.usdRounded, tier: 'Pro' as const, tokens: proQuote.credits },
        free: { price: 0, tier: 'Free' as const, tokens: 200 },
        creator: { price: creatorQuote.usdRounded, tier: 'Creator+' as const, tokens: creatorQuote.credits },
        scale: { price: scaleQuote.usdRounded, tier: 'Studio Scale' as const, tokens: scaleQuote.credits },
        business: { price: 0, tier: 'Business' as const, tokens: 0 },
      },
    };

    const details = subs[currency]?.[planId];
    if (!details) {
      throw new Error(`Invalid subscription planId (${planId}) or currency (${currency}).`);
    }
    return details;
  }

  /**
   * Calculates subscription details using the exact linear per-credit pricing algorithm:
   * - Pro (500..1,000 credits): $13.00 base + $0.026000 per credit (₹2.450383 per credit)
   * - Creator+ (3,000..6,000 credits): $65.00 base + $0.021667 per credit (₹2.041986 per credit)
   * - Studio Scale (9,000..12,000 credits): $170.00 base + $0.018889 per credit (₹1.780193 per credit)
   */
  getDynamicSubscriptionDetails(
    planId: 'pro' | 'lite' | 'free' | 'creator' | 'scale' | 'business',
    currency: 'INR' | 'USD',
    customTokensCount?: number,
    billingPeriod?: 'monthly' | 'yearly'
  ) {
    if (planId === 'business') {
      throw new Error('Business Entities plans require a custom deal quote. Contact algoeditofficial@gmail.com.');
    }

    const details = this.getSubscriptionDetails(planId, currency);
    if (planId === 'free') {
      const tokens = customTokensCount ?? details.tokens;
      return {
        price: 0,
        tier: details.tier,
        tokens,
      };
    }

    const tierId = planId === 'creator' ? 'creator' : planId === 'scale' ? 'scale' : 'pro';
    const spec = CREDIT_TIER_SPECS[tierId];
    const isYearly = billingPeriod === 'yearly';
    const requestedPerCycle = isYearly && customTokensCount && customTokensCount >= spec.minCredits * 12
      ? Math.round(customTokensCount / 12)
      : (customTokensCount ?? spec.minCredits);

    const quote = calculateCreditPrice(tierId, requestedPerCycle);
    const singleCyclePrice = currency === 'INR' ? quote.inrRounded : quote.usdRounded;
    const totalPrice = isYearly ? Number((singleCyclePrice * 12).toFixed(2)) : singleCyclePrice;
    const totalTokens = isYearly ? quote.credits * 12 : quote.credits;

    return {
      price: totalPrice,
      tier: details.tier + (isYearly ? ' (Annual)' : ''),
      tokens: totalTokens,
    };
  }

  /**
   * Dynamic local sandbox mock/stub Plan ID helper.
   */
  getPayPalPlanId(planId: 'pro' | 'lite' | 'free' | 'creator' | 'scale' | 'business', currency: 'INR' | 'USD', billingPeriod?: 'monthly' | 'yearly'): string {
    const suffix = billingPeriod === 'yearly' ? 'YEARLY-STUB' : 'STUB';
    return `PLAN-${planId.toUpperCase()}-${currency.toUpperCase()}-${suffix}`;
  }

  /**
   * Creates a PayPal Order for a one-time pack purchase.
   */
  async createOrder(
    userId: string,
    packId: 'pro' | 'lite' | 'scale' | 'basic_pack' | 'advanced_pack' | 'premium_pack',
    currency: 'INR' | 'USD',
    customTokensCount?: number
  ): Promise<PayPalOrderResponse> {
    this.log(`Creating order for user ${userId}, pack: ${packId}, currency: ${currency}, tokens: ${customTokensCount ?? 'default'}`);
    const details = this.getPackDetails(packId, currency, customTokensCount);
    const accessToken = await this.getAccessToken();

    const orderPayload = {
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: `pack_${packId}_${Date.now()}`,
          amount: {
            currency_code: currency,
            value: details.price.toString()
          },
          description: `AlgoEdit AI Studio - ${packId} Token Pack (${details.tokens} Tokens)`,
          custom_id: JSON.stringify({ userId, packId, currency, tokens: details.tokens })
        }
      ],
      application_context: {
        brand_name: 'AlgoEdit AI Studio',
        user_action: 'PAY_NOW',
        shipping_preference: 'NO_SHIPPING'
      }
    };

    const response = await fetch(`${config.paypal.apiUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(orderPayload)
    });

    if (!response.ok) {
      const errorData = await response.text();
      this.log('Failed to create order', true, { status: response.status, error: errorData });
      throw new Error(`PayPal Order Creation Failed: ${response.statusText}`);
    }

    return await response.json() as PayPalOrderResponse;
  }

  /**
   * Authoritative Redis-backed allocator with idempotency lock and best-effort Firestore mirror.
   */
  async allocateCredits(orderId: string, userId: string, tokens: number, packId: string, currency: string, rawData: any): Promise<{ success: boolean; tokensAdded: number; newBalance: number }> {
    const acquired = await redisSetNx(`paypal:captured:${orderId}`, {
      orderId,
      userId,
      tokens,
      packId,
      currency,
      capturedAt: new Date().toISOString(),
    });

    if (!acquired) {
      const currentBal = await creditLedgerService.getBalance(userId);
      this.log(`Payment transaction ${orderId} has already been processed previously. No double allocation performed.`);
      return { success: true, tokensAdded: 0, newBalance: currentBal };
    }

    const newBalance = await creditLedgerService.creditAccount({
      uid: userId,
      amount: tokens,
      type: 'PURCHASE',
      reason: `PayPal order ${orderId} (${packId})`,
      referenceId: orderId,
    });

    if (canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection('paypal_payments').doc(orderId).set({
            orderId,
            userId,
            tokens,
            packId,
            currency,
            status: 'COMPLETED',
            allocatedBalance: newBalance,
            capturedAt: new Date().toISOString(),
            rawData,
          }),
          1500
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }

    this.log(`Credit allocation success for User ${userId}. Allocated ${tokens} tokens. New total: ${newBalance}`);
    return {
      success: true,
      tokensAdded: tokens,
      newBalance,
    };
  }

  /**
   * Captures an authorized PayPal Order and allocates tokens after validating buyer ownership.
   */
  async captureOrder(orderId: string, authenticatedUid?: string): Promise<{ success: boolean; tokensAdded: number; newBalance: number }> {
    this.log(`Capturing order: ${orderId}`);
    const accessToken = await this.getAccessToken();

    const response = await fetch(`${config.paypal.apiUrl}/v2/checkout/orders/${orderId}/capture`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorData = await response.text();
      this.log('Failed to capture order', true, { orderId, status: response.status, error: errorData });
      throw new Error(`PayPal Order Capture Failed: ${response.statusText}`);
    }

    const orderData = await response.json();
    if (orderData.status !== 'COMPLETED') {
      throw new Error(`PayPal order ${orderId} is not completed (status: ${orderData.status}).`);
    }

    const purchaseUnit = orderData.purchase_units?.[0];
    const customMetadata = purchaseUnit?.custom_id ? JSON.parse(purchaseUnit.custom_id) : null;

    if (!customMetadata || !customMetadata.userId || !customMetadata.tokens) {
      this.log('Captured order is missing custom metadata', true, { orderData });
      throw new Error('Order metadata is corrupted or missing essential fields.');
    }

    const { userId, tokens, packId, currency } = customMetadata;
    if (authenticatedUid && userId !== authenticatedUid) {
      throw new Error('ACCESS_DENIED_OWNERSHIP_MISMATCH');
    }

    return await this.allocateCredits(orderId, userId, tokens, packId, currency, {
      id: orderData.id,
      status: orderData.status,
      paymentSource: orderData.payment_source
    });
  }

  /**
   * Prepares a live PayPal Subscription session via PayPal REST API. Fails explicitly if PayPal rejects or keys are missing.
   */
  async createSubscription(userId: string, planAlias: 'pro' | 'lite' | 'free' | 'creator' | 'scale' | 'business', currency: 'INR' | 'USD', tokens?: number, billingPeriod?: 'monthly' | 'yearly'): Promise<PayPalSubscriptionResponse> {
    this.log(`Preparing subscription for user ${userId}, planAlias: ${planAlias}, currency: ${currency}, tokens: ${tokens}, billingPeriod: ${billingPeriod}`);
    const details = this.getDynamicSubscriptionDetails(planAlias, currency, tokens, billingPeriod);
    const planId = this.getPayPalPlanId(planAlias, currency, billingPeriod);
    const accessToken = await this.getAccessToken();
    const baseUrl = process.env.APP_URL || (config.isDev ? 'http://localhost:3000' : 'https://ai-media.studio');

    const payload = {
      plan_id: planId,
      custom_id: JSON.stringify({ userId, planAlias, currency, tokens: details.tokens, billingPeriod }),
      application_context: {
        brand_name: 'AlgoEdit AI Studio',
        user_action: 'SUBSCRIBE_NOW',
        shipping_preference: 'NO_SHIPPING',
        return_url: `${baseUrl}/billing?paypal_sub=success`,
        cancel_url: `${baseUrl}/billing?paypal_sub=cancel`
      }
    };

    const response = await fetch(`${config.paypal.apiUrl}/v1/billing/subscriptions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      this.log(`PayPal REST Subscription API rejected request (Plan ID: ${planId})`, true, { status: response.status, error: errText });
      throw new Error(`PayPal subscription creation failed (${response.status}): ${errText}`);
    }

    return await response.json() as PayPalSubscriptionResponse;
  }

  /**
   * Verifies a live PayPal subscription status with PayPal REST API before activating tier & credits.
   */
  async activateSubscription(userId: string, subscriptionId: string, planAlias: 'pro' | 'lite' | 'free' | 'creator' | 'scale' | 'business', currency: 'INR' | 'USD', tokens?: number, billingPeriod?: 'monthly' | 'yearly'): Promise<void> {
    const accessToken = await this.getAccessToken();
    const verifyRes = await fetch(`${config.paypal.apiUrl}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!verifyRes.ok) {
      const errText = await verifyRes.text();
      throw new Error(`Unable to verify PayPal subscription ${subscriptionId} (${verifyRes.status}): ${errText}`);
    }

    const remoteSub = await verifyRes.json() as any;
    const remoteStatus = String(remoteSub?.status || '').toUpperCase();
    if (remoteStatus !== 'ACTIVE' && remoteStatus !== 'APPROVED') {
      throw new Error(`PayPal subscription ${subscriptionId} is not active (status: ${remoteStatus || 'UNKNOWN'}).`);
    }

    const acquired = await redisSetNx(`paypal:sub:activated:${subscriptionId}`, {
      subscriptionId,
      userId,
      planAlias,
      currency,
      activatedAt: new Date().toISOString(),
    });

    if (!acquired) {
      this.log(`Subscription ${subscriptionId} is already active in ledger. Skipping duplicate activation.`);
      return;
    }

    const details = this.getDynamicSubscriptionDetails(planAlias, currency, tokens, billingPeriod);
    const mappedPlan = planAlias === 'creator' ? 'Creator' : planAlias === 'scale' || planAlias === 'business' ? 'Business' : planAlias === 'free' ? 'Free' : 'Pro';

    await creditLedgerService.creditAccount({
      uid: userId,
      amount: details.tokens,
      type: 'SUBSCRIPTION',
      reason: `PayPal subscription ${subscriptionId} (${details.tier})`,
      referenceId: subscriptionId,
      planName: mappedPlan,
    });

    if (mappedPlan !== 'Free') {
      await storageQuotaService.updatePlanTier(userId, mappedPlan as any);
    }

    if (canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection('paypal_subscriptions').doc(subscriptionId).set({
            subscriptionId,
            userId,
            planAlias,
            currency,
            tokens: details.tokens,
            billingPeriod: billingPeriod || 'monthly',
            status: 'ACTIVE',
            activatedAt: new Date().toISOString()
          }),
          1500
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
  }

  /**
   * Processes a subscription cancel transaction payload securely on the backend.
   */
  async cancelSubscriptionInDb(subscriptionId: string): Promise<void> {
    this.log(`Processing subscription cancellation for ID: ${subscriptionId}`);
    
    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);
    const subSnap = await subRef.get();

    if (subSnap.exists) {
      const { userId } = subSnap.data() || {};
      if (userId) {
        const userRef = adminDb.collection('users').doc(userId);
        
        await adminDb.runTransaction(async (transaction) => {
          transaction.update(userRef, {
            creatorTier: 'Explorer',
            paypalSubscriptionId: '',
            subscriptionStatus: 'CANCELLED',
            subscriptionPlan: ''
          });

          transaction.update(subRef, {
            status: 'CANCELLED',
            cancelledAt: new Date().toISOString()
          });

          const notifId = `notif_${Date.now()}`;
          const notifRef = userRef.collection('notifications').doc(notifId);
          transaction.set(notifRef, {
            title: 'Subscription Cancelled',
            desc: `Your premium subscription ${subscriptionId} has been discontinued, and account restored to Explorer basic tier.`,
            read: false,
            icon: 'bell',
            createdAt: new Date()
          });
        });

        this.log(`Subscription ${subscriptionId} cancelled successfully for User ${userId}.`);
      }
    } else {
      this.log(`Subscription snapshot associated with ID ${subscriptionId} was not found in DB.`, true);
    }
  }

  /**
   * Processes a subscription expired transaction payload securely.
   */
  async expireSubscriptionInDb(subscriptionId: string): Promise<void> {
    this.log(`Processing subscription expiry for ID: ${subscriptionId}`);
    
    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);
    const subSnap = await subRef.get();

    if (subSnap.exists) {
      const { userId } = subSnap.data() || {};
      if (userId) {
        const userRef = adminDb.collection('users').doc(userId);
        
        await adminDb.runTransaction(async (transaction) => {
          transaction.update(userRef, {
            creatorTier: 'Explorer',
            paypalSubscriptionId: '',
            subscriptionStatus: 'EXPIRED',
            subscriptionPlan: ''
          });

          transaction.update(subRef, {
            status: 'EXPIRED',
            expiredAt: new Date().toISOString()
          });

          const notifId = `notif_${Date.now()}`;
          const notifRef = userRef.collection('notifications').doc(notifId);
          transaction.set(notifRef, {
            title: 'Subscription Expired',
            desc: `Your premium subscription ${subscriptionId} has expired. Active features have reverted to Explorer state.`,
            read: false,
            icon: 'bell',
            createdAt: new Date()
          });
        });

        this.log(`Subscription ${subscriptionId} expired successfully for User ${userId}.`);
      }
    }
  }

  private parseCustomId(customIdStr?: string): any {
    if (!customIdStr) return null;
    try {
      return JSON.parse(customIdStr);
    } catch {
      return null;
    }
  }

  async findUserIdBySubscriptionId(subscriptionId: string): Promise<string | null> {
    const subDoc = await adminDb.collection('paypal_subscriptions').doc(subscriptionId).get();
    if (subDoc.exists) {
      return subDoc.data()?.userId || null;
    }
    const usersSnap = await adminDb.collection('users').where('paypalSubscriptionId', '==', subscriptionId).limit(1).get();
    if (!usersSnap.empty) {
      return usersSnap.docs[0].id;
    }
    return null;
  }

  async handleSubscriptionCreated(event: any): Promise<void> {
    const resource = event.resource;
    const subscriptionId = resource.id;
    const customMetadata = this.parseCustomId(resource.custom_id);
    
    if (!customMetadata || !customMetadata.userId) {
      this.log('Subscription created is missing custom metadata', true, { resource });
      return;
    }

    const { userId, planAlias, currency, tokens, billingPeriod } = customMetadata;
    const details = this.getDynamicSubscriptionDetails(planAlias, currency, tokens, billingPeriod);

    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);
    await subRef.set({
      subscriptionId,
      userId,
      planAlias,
      currency,
      tokens: details.tokens,
      billingPeriod: billingPeriod || 'monthly',
      status: 'CREATED',
      createdAt: new Date().toISOString()
    });

    const userRef = adminDb.collection('users').doc(userId);
    const userDoc = await userRef.get();
    const userData = userDoc.data();
    const userEmail = userData?.email || 'user@algoedit.com';
    const userName = userData?.name || 'AlgoEdit Member';

    await userRef.update({
      paypalSubscriptionId: subscriptionId,
      subscriptionStatus: 'CREATED',
      subscriptionPlan: planAlias
    });

    const notifId = `notif_${Date.now()}`;
    await userRef.collection('notifications').doc(notifId).set({
      title: 'Subscription Created',
      desc: 'Your subscription request has been created successfully.',
      read: false,
      icon: 'zap',
      createdAt: new Date()
    });

    await emailService.sendWelcomeEmail(userEmail, userName);
  }

  async handleSubscriptionActivated(event: any): Promise<void> {
    const resource = event.resource;
    const subscriptionId = resource.id;
    let customMetadata = this.parseCustomId(resource.custom_id);

    let userId = customMetadata?.userId;
    let planAlias = customMetadata?.planAlias || 'pro';
    let currency = customMetadata?.currency || 'USD';
    let tokens = customMetadata?.tokens;
    let billingPeriod = customMetadata?.billingPeriod || 'monthly';

    if (!userId) {
      userId = await this.findUserIdBySubscriptionId(subscriptionId);
      if (!userId) {
        this.log(`Could not find user for activated subscription: ${subscriptionId}`, true);
        return;
      }
      const subDoc = await adminDb.collection('paypal_subscriptions').doc(subscriptionId).get();
      if (subDoc.exists) {
        const d = subDoc.data();
        planAlias = d?.planAlias || planAlias;
        currency = d?.currency || currency;
        tokens = d?.tokens || tokens;
        billingPeriod = d?.billingPeriod || billingPeriod;
      }
    }

    const details = this.getDynamicSubscriptionDetails(planAlias, currency, tokens, billingPeriod);
    const userRef = adminDb.collection('users').doc(userId);
    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);

    await adminDb.runTransaction(async (transaction) => {
      const subSnap = await transaction.get(subRef);
      if (subSnap.exists && subSnap.data()?.status === 'ACTIVE') {
        this.log(`Subscription ${subscriptionId} already active in database. Skipping duplicate activation.`);
        return;
      }

      const userDocSnap = await transaction.get(userRef);
      const currentTokens = userDocSnap.exists ? (userDocSnap.data()?.tokens ?? 0) : 100;

      transaction.set(subRef, {
        subscriptionId,
        userId,
        planAlias,
        currency,
        tokens: details.tokens,
        billingPeriod,
        status: 'ACTIVE',
        activatedAt: new Date().toISOString()
      }, { merge: true });

      transaction.update(userRef, {
        creatorTier: details.tier,
        paypalSubscriptionId: subscriptionId,
        subscriptionStatus: 'ACTIVE',
        subscriptionPlan: planAlias,
        tokens: currentTokens + details.tokens
      });

      const notifId = `notif_${Date.now()}`;
      const notifRef = userRef.collection('notifications').doc(notifId);
      transaction.set(notifRef, {
        title: 'Subscription Activated',
        desc: 'Subscription activated successfully. Premium features are now available.',
        read: false,
        icon: 'sparkles',
        createdAt: new Date()
      });
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendActivationEmail(userEmail, details.tier, details.tokens);
  }

  async handleSubscriptionUpdated(event: any): Promise<void> {
    const resource = event.resource;
    const subscriptionId = resource.id;
    const userId = await this.findUserIdBySubscriptionId(subscriptionId);

    if (!userId) {
      this.log(`Could not find user for updated subscription: ${subscriptionId}`, true);
      return;
    }

    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);
    const userRef = adminDb.collection('users').doc(userId);

    const planAlias = resource.plan_id ? resource.plan_id.split('-')[1]?.toLowerCase() : 'pro';
    
    await subRef.update({
      status: 'UPDATED',
      updatedAt: new Date().toISOString(),
      rawUpdate: resource
    });

    await userRef.update({
      subscriptionStatus: 'UPDATED'
    });

    const notifId = `notif_${Date.now()}`;
    await userRef.collection('notifications').doc(notifId).set({
      title: 'Subscription Updated',
      desc: 'Your subscription details have been updated.',
      read: false,
      icon: 'bell',
      createdAt: new Date()
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendUpdateEmail(userEmail, planAlias.toUpperCase());
  }

  async handleSubscriptionCancelled(event: any): Promise<void> {
    const resource = event.resource;
    const subscriptionId = resource.id;
    const userId = await this.findUserIdBySubscriptionId(subscriptionId);

    if (!userId) {
      this.log(`Could not find user for cancelled subscription: ${subscriptionId}`, true);
      return;
    }

    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);
    const userRef = adminDb.collection('users').doc(userId);

    const nextBillingTime = resource.billing_info?.next_billing_time;
    const endDateStr = nextBillingTime ? new Date(nextBillingTime).toLocaleDateString() : new Date(Date.now() + 30*24*60*60*1000).toLocaleDateString();

    await adminDb.runTransaction(async (transaction) => {
      transaction.update(subRef, {
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString()
      });

      transaction.update(userRef, {
        subscriptionStatus: 'CANCELLED_PENDING_END',
        subscriptionEndsAt: nextBillingTime || new Date(Date.now() + 30*24*60*60*1000).toISOString()
      });

      const notifId = `notif_${Date.now()}`;
      const notifRef = userRef.collection('notifications').doc(notifId);
      transaction.set(notifRef, {
        title: 'Subscription Cancelled',
        desc: 'Your subscription has been cancelled. Premium access remains available until the current period ends.',
        read: false,
        icon: 'bell',
        createdAt: new Date()
      });
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendCancellationEmail(userEmail, endDateStr);
  }

  async handleSubscriptionSuspended(event: any): Promise<void> {
    const resource = event.resource;
    const subscriptionId = resource.id;
    const userId = await this.findUserIdBySubscriptionId(subscriptionId);

    if (!userId) {
      this.log(`Could not find user for suspended subscription: ${subscriptionId}`, true);
      return;
    }

    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);
    const userRef = adminDb.collection('users').doc(userId);

    await adminDb.runTransaction(async (transaction) => {
      transaction.update(subRef, {
        status: 'SUSPENDED',
        suspendedAt: new Date().toISOString()
      });

      transaction.update(userRef, {
        creatorTier: 'Explorer',
        subscriptionStatus: 'SUSPENDED'
      });

      const notifId = `notif_${Date.now()}`;
      const notifRef = userRef.collection('notifications').doc(notifId);
      transaction.set(notifRef, {
        title: 'Subscription Suspended',
        desc: 'Payment issue detected. Your subscription has been suspended. Please update your payment method.',
        read: false,
        icon: 'bell',
        createdAt: new Date()
      });
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendSuspendedEmail(userEmail);
  }

  async handleSubscriptionExpired(event: any): Promise<void> {
    const resource = event.resource;
    const subscriptionId = resource.id;
    const userId = await this.findUserIdBySubscriptionId(subscriptionId);

    if (!userId) {
      this.log(`Could not find user for expired subscription: ${subscriptionId}`, true);
      return;
    }

    const subRef = adminDb.collection('paypal_subscriptions').doc(subscriptionId);
    const userRef = adminDb.collection('users').doc(userId);

    await adminDb.runTransaction(async (transaction) => {
      transaction.update(subRef, {
        status: 'EXPIRED',
        expiredAt: new Date().toISOString()
      });

      transaction.update(userRef, {
        creatorTier: 'Explorer',
        paypalSubscriptionId: '',
        subscriptionStatus: 'EXPIRED',
        subscriptionPlan: ''
      });

      const notifId = `notif_${Date.now()}`;
      const notifRef = userRef.collection('notifications').doc(notifId);
      transaction.set(notifRef, {
        title: 'Subscription Expired',
        desc: 'Your subscription has expired.',
        read: false,
        icon: 'bell',
        createdAt: new Date()
      });
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendExpiredEmail(userEmail);
  }

  async handlePaymentCompleted(event: any): Promise<void> {
    const resource = event.resource;
    const customId = resource.custom_id;
    const transactionId = resource.id;
    const amountVal = resource.amount?.value ? parseFloat(resource.amount.value) : 0;
    const currency = resource.amount?.currency_code || 'USD';

    let userId = null;
    let tokens = 0;
    let packId = 'custom';

    const customMetadata = this.parseCustomId(customId);
    if (customMetadata && customMetadata.userId) {
      userId = customMetadata.userId;
      tokens = customMetadata.tokens || 0;
      packId = customMetadata.packId || 'custom';
    } else {
      const subscriptionId = resource.billing_agreement_id;
      if (subscriptionId) {
        userId = await this.findUserIdBySubscriptionId(subscriptionId);
        const subDoc = await adminDb.collection('paypal_subscriptions').doc(subscriptionId).get();
        if (subDoc.exists) {
          const d = subDoc.data();
          tokens = d?.tokens || 0;
          packId = d?.planAlias || 'pro';
        }
      }
    }

    if (!userId) {
      this.log(`Could not locate user for completed payment transaction: ${transactionId}`, true);
      return;
    }

    await this.allocateCredits(transactionId, userId, tokens, packId, currency, resource);

    const userRef = adminDb.collection('users').doc(userId);
    const notifId = `notif_pay_${Date.now()}`;
    await userRef.collection('notifications').doc(notifId).set({
      title: 'Payment Received',
      desc: 'Payment received successfully.',
      read: false,
      icon: 'zap',
      createdAt: new Date()
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendPaymentReceiptEmail(userEmail, transactionId, amountVal, currency);
  }

  async handlePaymentDenied(event: any): Promise<void> {
    const resource = event.resource;
    const transactionId = resource.id;
    const customId = resource.custom_id;
    let userId = null;

    const customMetadata = this.parseCustomId(customId);
    if (customMetadata && customMetadata.userId) {
      userId = customMetadata.userId;
    } else {
      const subscriptionId = resource.billing_agreement_id;
      if (subscriptionId) {
        userId = await this.findUserIdBySubscriptionId(subscriptionId);
      }
    }

    if (!userId) {
      this.log(`Could not find user for denied payment: ${transactionId}`, true);
      return;
    }

    const failureId = `fail_${transactionId || Date.now()}`;
    await adminDb.collection('paypal_payment_failures').doc(failureId).set({
      id: failureId,
      transactionId,
      userId,
      amount: resource.amount || null,
      reason: resource.state_reason || 'Denied',
      deniedAt: new Date().toISOString(),
      rawData: resource
    });

    const userRef = adminDb.collection('users').doc(userId);
    const notifId = `notif_fail_${Date.now()}`;
    await userRef.collection('notifications').doc(notifId).set({
      title: 'Payment Failed',
      desc: 'Payment failed. Please try again or update your payment method.',
      read: false,
      icon: 'bell',
      createdAt: new Date()
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendSuspendedEmail(userEmail);
  }

  async handlePaymentRefunded(event: any): Promise<void> {
    const resource = event.resource;
    const transactionId = resource.id;
    const customId = resource.custom_id;
    const amountVal = resource.amount?.total ? parseFloat(resource.amount.total) : 0;
    const currency = resource.amount?.currency || 'USD';
    let userId = null;

    const customMetadata = this.parseCustomId(customId);
    if (customMetadata && customMetadata.userId) {
      userId = customMetadata.userId;
    } else {
      const subscriptionId = resource.billing_agreement_id;
      if (subscriptionId) {
        userId = await this.findUserIdBySubscriptionId(subscriptionId);
      }
    }

    if (!userId) {
      this.log(`Could not find user for refunded payment: ${transactionId}`, true);
      return;
    }

    const refundRef = adminDb.collection('paypal_refunds').doc(transactionId || `ref_${Date.now()}`);
    await refundRef.set({
      id: transactionId,
      userId,
      amount: amountVal,
      currency,
      refundedAt: new Date().toISOString(),
      rawData: resource
    });

    const userRef = adminDb.collection('users').doc(userId);
    await adminDb.runTransaction(async (transaction) => {
      const userDoc = await transaction.get(userRef);
      if (userDoc.exists) {
        transaction.update(userRef, {
          creatorTier: 'Explorer',
          subscriptionStatus: 'REFUNDED'
        });
      }
    });

    const notifId = `notif_ref_${Date.now()}`;
    await userRef.collection('notifications').doc(notifId).set({
      title: 'Payment Refunded',
      desc: 'Your payment has been refunded successfully.',
      read: false,
      icon: 'bell',
      createdAt: new Date()
    });

    const userSnap = await userRef.get();
    const userEmail = userSnap.data()?.email || 'user@algoedit.com';
    await emailService.sendRefundEmail(userEmail, amountVal, currency);
  }

  async processWebhookEvent(event: any): Promise<void> {
    const eventId = event.id;
    const eventType = event.event_type;
    
    const eventRef = adminDb.collection('paypal_webhook_events').doc(eventId);
    const eventSnap = await eventRef.get();
    
    if (eventSnap.exists && eventSnap.data()?.status === 'PROCESSED') {
      this.log(`[Idempotency] Webhook Event ${eventId} (${eventType}) already processed. Skipping.`);
      return;
    }

    await eventRef.set({
      eventId,
      eventType,
      receivedAt: new Date().toISOString(),
      status: 'PROCESSING',
      payload: event
    });

    try {
      this.log(`[Webhook Executor] Executing handler for: ${eventType}`);
      switch (eventType) {
        case 'BILLING.SUBSCRIPTION.CREATED':
          await this.handleSubscriptionCreated(event);
          break;
        case 'BILLING.SUBSCRIPTION.ACTIVATED':
          await this.handleSubscriptionActivated(event);
          break;
        case 'BILLING.SUBSCRIPTION.UPDATED':
          await this.handleSubscriptionUpdated(event);
          break;
        case 'BILLING.SUBSCRIPTION.CANCELLED':
          await this.handleSubscriptionCancelled(event);
          break;
        case 'BILLING.SUBSCRIPTION.SUSPENDED':
          await this.handleSubscriptionSuspended(event);
          break;
        case 'BILLING.SUBSCRIPTION.EXPIRED':
          await this.handleSubscriptionExpired(event);
          break;
        case 'PAYMENT.CAPTURE.COMPLETED':
        case 'PAYMENT.SALE.COMPLETED':
          await this.handlePaymentCompleted(event);
          break;
        case 'PAYMENT.SALE.DENIED':
          await this.handlePaymentDenied(event);
          break;
        case 'PAYMENT.SALE.REFUNDED':
          await this.handlePaymentRefunded(event);
          break;
        default:
          this.log(`Unhandled or unrecognized PayPal Webhook Event type: ${eventType}`);
      }

      await eventRef.update({
        status: 'PROCESSED',
        processedAt: new Date().toISOString()
      });
      this.log(`Webhook Event ${eventId} successfully processed.`);
    } catch (err: any) {
      await eventRef.update({
        status: 'FAILED',
        error: err.message,
        failedAt: new Date().toISOString()
      });
      this.log(`Webhook Event ${eventId} handler execution failed: ${err.message}`, true, { error: err });
      throw err;
    }
  }

  /**
   * Verifies incoming webhook signatures through PayPal REST endpoints.
   */
  async verifyWebhookSignature(reqBody: any, headers: any, webhookId: string): Promise<boolean> {
    this.log('Verifying webhook signature');

    if (!apiProviderRegistry.isProviderAvailable('paypal')) {
      this.log('PayPal webhook verification skipped: PayPal integration is disabled or unconfigured.', true);
      return false;
    }
    const paypalCfg = apiProviderRegistry.getProviderFields('paypal');
    const resolvedWebhookId = webhookId && webhookId !== 'sandbox-verified' ? webhookId : paypalCfg.webhookId;

    if (!paypalCfg.clientId || !paypalCfg.clientSecret || !resolvedWebhookId || resolvedWebhookId === 'sandbox-verified') {
      this.log('PayPal webhook verification failed: missing PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, or PAYPAL_WEBHOOK_ID.', true);
      return false;
    }

    try {
      const accessToken = await this.getAccessToken();

      const payload = {
        transmission_id: headers['paypal-transmission-id'] || headers['Paypal-Transmission-Id'],
        transmission_time: headers['paypal-transmission-time'] || headers['Paypal-Transmission-Time'],
        cert_url: headers['paypal-cert-url'] || headers['Paypal-Cert-Url'],
        auth_algo: headers['paypal-auth-algo'] || headers['Paypal-Auth-Algo'],
        transmission_sig: headers['paypal-transmission-sig'] || headers['Paypal-Transmission-Sig'],
        webhook_id: webhookId,
        webhook_event: reqBody
      };

      const response = await fetch(`${config.paypal.apiUrl}/v1/notifications/verify-webhook-signature`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        this.log('Webhook verification API call rejected by PayPal', true, { status: response.status });
        return false;
      }

      const result = await response.json();
      this.log('Webhook signature verification result', false, { status: result.verification_status });
      return result.verification_status === 'SUCCESS';
    } catch (e: any) {
      this.log(`Webhook signature verification errored: ${e.message}`, true);
      return false;
    }
  }
}

export const paypalService = new PayPalService();
