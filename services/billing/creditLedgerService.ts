import crypto from 'crypto';
import { getRedisClient, redisDel, redisEval, redisGet, redisLpush, redisLrange, redisLtrim, redisSet, redisSetNx } from '../../lib/redis';
import { emailService, isValidEmailAddress } from './emailService';
import { adminDb } from '../firebaseAdmin';
import { canUseFirestoreAdmin, markFirestoreAdminError, withFirestoreTimeout } from '../firestoreHealth';

export const SIGNUP_BONUS_TOKENS = 15;
export const LOW_CREDIT_THRESHOLD = 5;

const PLUS_TAG_PROVIDERS = new Set<string>([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
  'proton.me', 'protonmail.com', 'pm.me', 'icloud.com', 'me.com', 'mac.com',
  'yahoo.com', 'ymail.com', 'fastmail.com', 'fastmail.fm',
]);

export interface EmailPreferences {
  transactional: boolean;
  loginAlerts: boolean;
  creditAlerts: boolean;
  marketing: boolean;
  lowCreditAlerts?: boolean;
  productUpdates?: boolean;
  marketingEmails?: boolean;
  updatedAt?: string;
}

export const DEFAULT_EMAIL_PREFERENCES: EmailPreferences = {
  transactional: true,
  loginAlerts: true,
  creditAlerts: true,
  marketing: false,
  lowCreditAlerts: true,
  productUpdates: true,
  marketingEmails: false,
};

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  type: 'SIGNUP_BONUS' | 'DEDUCT' | 'REFUND' | 'PURCHASE' | 'SUBSCRIPTION' | 'ADMIN_ADJUST';
  delta: number;
  balanceAfter: number;
  reason: string;
  requestId?: string;
  createdAt: string;
}

export interface UserSessionProfile {
  uid: string;
  email: string;
  canonicalEmail: string;
  canonicalEmailKey: string;
  name: string;
  providerId: string;
  plan: string;
  tokens: number;
  isNewAccount: boolean;
  welcomeEmailSent: boolean;
  loginAlertSent: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export function analyzeCanonicalEmail(rawEmail: string) {
  const normalized = String(rawEmail || '').trim().toLowerCase();
  const atIdx = normalized.lastIndexOf('@');
  const local = atIdx > 0 ? normalized.slice(0, atIdx) : normalized;
  let domain = atIdx > 0 ? normalized.slice(atIdx + 1) : '';
  if (domain === 'googlemail.com') domain = 'gmail.com';

  let canonicalLocal = local;
  if (PLUS_TAG_PROVIDERS.has(domain)) {
    const plusIdx = canonicalLocal.indexOf('+');
    if (plusIdx > 0) canonicalLocal = canonicalLocal.slice(0, plusIdx);
  }
  if (domain === 'gmail.com') {
    canonicalLocal = canonicalLocal.replace(/\./g, '');
  }

  const canonicalEmail = domain ? `${canonicalLocal}@${domain}` : normalized;
  const hash = crypto.createHash('sha256').update(canonicalEmail).digest('hex').slice(0, 48);
  return {
    normalizedEmail: normalized,
    canonicalEmail,
    canonicalEmailKey: `email_${hash}`,
  };
}

const LUA_ATOMIC_DEDUCT = `
local balKey = KEYS[1]
local cost = tonumber(ARGV[1])
local defaultBal = tonumber(ARGV[2])
local curRaw = redis.call('GET', balKey)
local cur
if curRaw == false then
  cur = defaultBal
  redis.call('SET', balKey, cur)
else
  cur = tonumber(curRaw) or 0
end
if cur < cost then
  return {0, cur}
end
local nextBal = cur - cost
redis.call('SET', balKey, nextBal)
return {1, nextBal}
`;

const LUA_ATOMIC_ADD = `
local balKey = KEYS[1]
local delta = tonumber(ARGV[1])
local curRaw = redis.call('GET', balKey)
local cur = tonumber(curRaw) or 0
local nextBal = cur + delta
if nextBal < 0 then
  nextBal = 0
end
redis.call('SET', balKey, nextBal)
return nextBal
`;

export class CreditLedgerService {
  private balKey(uid: string) { return `credits:bal:${uid}`; }
  private profileKey(uid: string) { return `user:profile:${uid}`; }
  private ledgerKey(uid: string) { return `credits:ledger:${uid}`; }
  private alertStateKey(uid: string) { return `credits:alerts:${uid}`; }
  private prefsKey(uid: string) { return `email:prefs:${uid}`; }

  private async mirrorUserDoc(uid: string, patch: Record<string, unknown>) {
    if (!canUseFirestoreAdmin()) return;
    try {
      await withFirestoreTimeout(
        adminDb.collection('users').doc(uid).set(patch, { merge: true }),
        1500
      );
    } catch (err) {
      markFirestoreAdminError(err);
    }
  }

  async getPreferences(uid: string): Promise<EmailPreferences> {
    const stored = await redisGet<EmailPreferences>(this.prefsKey(uid));
    const merged: EmailPreferences = { ...DEFAULT_EMAIL_PREFERENCES, ...(stored || {}) };
    merged.lowCreditAlerts = merged.lowCreditAlerts ?? merged.creditAlerts;
    merged.productUpdates = merged.productUpdates ?? merged.transactional;
    merged.marketingEmails = merged.marketingEmails ?? merged.marketing;
    return merged;
  }

  async setPreferences(uid: string, prefs: Partial<EmailPreferences>): Promise<EmailPreferences> {
    const current = await this.getPreferences(uid);
    const creditAlerts = prefs.creditAlerts ?? prefs.lowCreditAlerts ?? current.creditAlerts;
    const marketing = prefs.marketing ?? prefs.marketingEmails ?? current.marketing;
    const productUpdates = prefs.productUpdates ?? current.productUpdates ?? true;
    const updated: EmailPreferences = {
      ...current,
      transactional: prefs.transactional ?? current.transactional,
      loginAlerts: prefs.loginAlerts ?? current.loginAlerts,
      creditAlerts,
      lowCreditAlerts: creditAlerts,
      productUpdates,
      marketing,
      marketingEmails: marketing,
      updatedAt: new Date().toISOString(),
    };
    await redisSet(this.prefsKey(uid), updated);
    await this.mirrorUserDoc(uid, { emailPreferences: updated });
    return updated;
  }

  async getBalance(uid: string): Promise<number> {
    const raw = await redisGet<number | string>(this.balKey(uid));
    if (raw !== null && raw !== undefined) {
      return Math.max(0, Number(raw) || 0);
    }
    if (canUseFirestoreAdmin()) {
      try {
        const snap = await withFirestoreTimeout(adminDb.collection('users').doc(uid).get(), 1500);
        if (snap.exists) {
          const tokens = Number(snap.data()?.tokens);
          if (Number.isFinite(tokens) && tokens >= 0) {
            await redisSet(this.balKey(uid), tokens);
            return tokens;
          }
        }
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
    return 0;
  }

  async getProfile(uid: string): Promise<Partial<UserSessionProfile> | null> {
    return redisGet<Partial<UserSessionProfile>>(this.profileKey(uid));
  }

  async appendLedger(entry: CreditLedgerEntry): Promise<void> {
    await redisLpush(this.ledgerKey(entry.userId), entry);
    await redisLtrim(this.ledgerKey(entry.userId), 0, 199);
  }

  async getLedger(uid: string, limit: number = 50): Promise<CreditLedgerEntry[]> {
    const items = await redisLrange<CreditLedgerEntry>(this.ledgerKey(uid), 0, Math.max(0, limit - 1));
    return Array.isArray(items) ? items : [];
  }

  /**
   * Synchronizes an authenticated Firebase user with the Redis credit & account ledger.
   * - Grants 15 starter credits strictly once per canonical email across all auth providers.
   * - Sends "Welcome to AlgoEdit!" strictly once on first registration.
   * - Sends Login Alert only when user has been inactive for >= LOGIN_INACTIVITY_COOLDOWN_MS (default 24h)
   *   and when loginAlerts preference is enabled.
   */
  async syncSessionAccount(params: {
    uid: string;
    email?: string;
    name?: string;
    providerId?: string;
    ipAddress?: string;
  }): Promise<UserSessionProfile> {
    const uid = params.uid;
    const rawEmail = params.email || `${uid}@no-email.local`;
    const emailInfo = analyzeCanonicalEmail(rawEmail);
    const existingProfile = await redisGet<UserSessionProfile>(this.profileKey(uid));
    const nowIso = new Date().toISOString();
    const displayName = (params.name || existingProfile?.name || rawEmail.split('@')[0] || 'Creator').trim();
    const providerId = params.providerId || existingProfile?.providerId || 'password';

    let isNewAccount = false;
    let tokens = await redisGet<number | string>(this.balKey(uid));

    if (!existingProfile || tokens === null || tokens === undefined) {
      isNewAccount = !existingProfile;
      // Atomic claim lock on canonical email hash so the same person cannot claim 15 credits twice
      const claimKey = `credits:email_claim:${emailInfo.canonicalEmailKey}`;
      const claimedBonus = await redisSetNx(claimKey, {
        firstUid: uid,
        canonicalEmail: emailInfo.canonicalEmail,
        claimedAt: nowIso,
      });

      const initialCredits = claimedBonus ? SIGNUP_BONUS_TOKENS : 0;
      const setFirstBalance = await redisSetNx(this.balKey(uid), initialCredits);
      const resolvedBalance = setFirstBalance ? initialCredits : await this.getBalance(uid);
      tokens = resolvedBalance;

      if (setFirstBalance && initialCredits > 0) {
        await this.appendLedger({
          id: `led_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          userId: uid,
          type: 'SIGNUP_BONUS',
          delta: initialCredits,
          balanceAfter: resolvedBalance,
          reason: 'One-time new account starter credits',
          createdAt: nowIso,
        });
      }
    }

    const numericBalance = Math.max(0, Number(tokens) || 0);
    const createdAt = existingProfile?.createdAt || nowIso;

    // 1. One-time Welcome email strictly once per canonical email / UID (never on repeat logins)
    let welcomeEmailSent = false;
    if (isValidEmailAddress(emailInfo.normalizedEmail)) {
      const welcomeLockKey = `email:welcome:sent:${emailInfo.canonicalEmailKey}`;
      const acquiredWelcomeLock = await redisSetNx(welcomeLockKey, { uid, sentAt: nowIso });
      if (acquiredWelcomeLock) {
        const dispatch = await emailService.sendWelcomeEmail(
          emailInfo.normalizedEmail,
          displayName,
          existingProfile?.plan || 'Explorer',
          numericBalance,
          `welcome_${emailInfo.canonicalEmailKey}`
        );
        welcomeEmailSent = dispatch.success;
      }
    }

    // 2. Cooldown-gated Login Alert (only if not newly welcomed in the same millisecond AND inactive >= cooldown)
    let loginAlertSent = false;
    if (!welcomeEmailSent && !isNewAccount && isValidEmailAddress(emailInfo.normalizedEmail)) {
      const prefs = await this.getPreferences(uid);
      if (prefs.loginAlerts && prefs.transactional) {
        const cooldownMs = Math.max(60_000, Number(process.env.LOGIN_INACTIVITY_COOLDOWN_MS || 86_400_000));
        const cooldownSec = Math.ceil(cooldownMs / 1000);
        const loginCooldownKey = `email:login_cooldown:${uid}`;
        const acquiredLoginAlert = await redisSetNx(loginCooldownKey, { at: nowIso }, cooldownSec);
        if (acquiredLoginAlert) {
          const dispatch = await emailService.sendLoginAlertEmail(emailInfo.normalizedEmail, {
            userName: displayName,
            provider: providerId,
            ipAddress: params.ipAddress,
            timestamp: nowIso,
            idempotencyKey: `login_${uid}_${Math.floor(Date.now() / cooldownMs)}`,
          });
          loginAlertSent = dispatch.success;
        }
      }
    }

    const profile: UserSessionProfile = {
      uid,
      email: emailInfo.normalizedEmail,
      canonicalEmail: emailInfo.canonicalEmail,
      canonicalEmailKey: emailInfo.canonicalEmailKey,
      name: displayName,
      providerId,
      plan: existingProfile?.plan || 'Free',
      tokens: numericBalance,
      isNewAccount,
      welcomeEmailSent,
      loginAlertSent,
      createdAt,
      lastActiveAt: nowIso,
    };

    await redisSet(this.profileKey(uid), profile);
    await this.mirrorUserDoc(uid, {
      uid,
      email: profile.email,
      canonicalEmail: profile.canonicalEmail,
      canonicalEmailKey: profile.canonicalEmailKey,
      name: profile.name,
      tokens: numericBalance,
      creditBalance: numericBalance,
      plan: profile.plan,
      lastActiveAt: nowIso,
    });

    return profile;
  }

  /**
   * Checks threshold crossings and triggers transactional Resend emails:
   * - balance == 0 -> exact subject "Your AlgoEdit credits have been exhausted."
   * - 1 <= balance <= 5 -> exact subject "Your AlgoEdit credits are running low!"
   */
  private async evaluateCreditAlertEmails(uid: string, balanceAfter: number, userEmail?: string, userName?: string) {
    const profile = await this.getProfile(uid);
    const email = userEmail || profile?.email || '';
    if (!isValidEmailAddress(email)) return;

    const prefs = await this.getPreferences(uid);
    if (!prefs.creditAlerts || !prefs.transactional) return;

    const state = (await redisGet<{ lowSentAt?: string; exhaustedSentAt?: string }>(this.alertStateKey(uid))) || {};

    if (balanceAfter <= 0 && !state.exhaustedSentAt) {
      state.exhaustedSentAt = new Date().toISOString();
      await redisSet(this.alertStateKey(uid), state);
      await emailService.sendCreditBalanceNotificationEmail(email, {
        userName: userName || profile?.name,
        creditsDelta: 0,
        newBalance: 0,
        eventType: 'EXHAUSTED',
        reason: 'Credit balance reached zero',
        idempotencyKey: `credits_exhausted_${uid}_${Date.now()}`,
      });
    } else if (balanceAfter > 0 && balanceAfter <= LOW_CREDIT_THRESHOLD && !state.lowSentAt) {
      state.lowSentAt = new Date().toISOString();
      await redisSet(this.alertStateKey(uid), state);
      await emailService.sendCreditBalanceNotificationEmail(email, {
        userName: userName || profile?.name,
        creditsDelta: 0,
        newBalance: balanceAfter,
        eventType: 'LOW_BALANCE',
        reason: 'Low credit threshold reached',
        idempotencyKey: `credits_low_${uid}_${Date.now()}`,
      });
    }
  }

  /**
   * Atomically deducts AI credits from Redis ledger with idempotency protection.
   * Ensures balance never drops below 0 and dispatches low/exhausted emails once per cycle.
   */
  async deductCredits(params: {
    uid: string;
    cost: number;
    reason: string;
    requestId?: string;
    userEmail?: string;
    userName?: string;
  }): Promise<{ ok: boolean; balance: number; deducted: number; alreadyProcessed?: boolean }> {
    const cost = Math.max(1, Math.floor(params.cost));
    const uid = params.uid;

    if (params.requestId) {
      const idemKey = `credits:idem:${uid}:${params.requestId}`;
      const existing = await redisGet<{ balance: number; deducted: number }>(idemKey);
      if (existing) {
        return { ok: true, balance: existing.balance, deducted: existing.deducted, alreadyProcessed: true };
      }
      const locked = await redisSetNx(idemKey, { status: 'PENDING', balance: await this.getBalance(uid), deducted: 0 }, 3600);
      if (!locked) {
        const retryRead = await redisGet<{ balance: number; deducted: number }>(idemKey);
        return { ok: true, balance: retryRead?.balance ?? await this.getBalance(uid), deducted: retryRead?.deducted ?? 0, alreadyProcessed: true };
      }
    }

    const res = await redisEval<[number, number]>(LUA_ATOMIC_DEDUCT, [this.balKey(uid)], [cost, 0]);
    const allowed = Number(res?.[0]) === 1;
    const balance = Math.max(0, Number(res?.[1]) || 0);

    if (!allowed) {
      if (params.requestId) {
        await redisDel(`credits:idem:${uid}:${params.requestId}`);
      }
      return { ok: false, balance, deducted: 0 };
    }

    if (params.requestId) {
      await redisSet(`credits:idem:${uid}:${params.requestId}`, { status: 'COMMITTED', balance, deducted: cost }, 60 * 60 * 24);
    }

    await this.appendLedger({
      id: `led_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: uid,
      type: 'DEDUCT',
      delta: -cost,
      balanceAfter: balance,
      reason: params.reason,
      requestId: params.requestId,
      createdAt: new Date().toISOString(),
    });

    await this.mirrorUserDoc(uid, { tokens: balance, creditBalance: balance });
    await this.evaluateCreditAlertEmails(uid, balance, params.userEmail, params.userName);

    return { ok: true, balance, deducted: cost };
  }

  async refundCredits(params: {
    uid: string;
    amount: number;
    reason: string;
    requestId?: string;
    requirePriorDeduction?: boolean;
  }): Promise<number> {
    let amount = Math.max(1, Math.floor(params.amount));

    if (params.requirePriorDeduction) {
      if (!params.requestId) {
        const err: any = new Error('A valid deduction requestId is required to process a refund.');
        err.statusCode = 400;
        err.code = 'MISSING_REQUEST_ID';
        throw err;
      }
      const prior = await redisGet<{ status?: string; deducted?: number }>(
        `credits:idem:${params.uid}:${params.requestId}`
      );
      if (!prior || prior.status !== 'COMMITTED' || !prior.deducted || prior.deducted <= 0) {
        const err: any = new Error('No eligible committed deduction found for this requestId.');
        err.statusCode = 404;
        err.code = 'REFUND_NOT_ELIGIBLE';
        throw err;
      }
      amount = Math.min(amount, Math.floor(prior.deducted));
    }

    if (params.requestId) {
      const refundIdem = `credits:refund:${params.uid}:${params.requestId}`;
      const acquired = await redisSetNx(refundIdem, { refundedAt: new Date().toISOString() }, 60 * 60 * 24);
      if (!acquired) {
        return this.getBalance(params.uid);
      }
    }

    const balance = Number(await redisEval<number>(LUA_ATOMIC_ADD, [this.balKey(params.uid)], [amount])) || 0;
    await this.appendLedger({
      id: `led_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: params.uid,
      type: 'REFUND',
      delta: amount,
      balanceAfter: balance,
      reason: params.reason,
      requestId: params.requestId,
      createdAt: new Date().toISOString(),
    });
    await this.mirrorUserDoc(params.uid, { tokens: balance, creditBalance: balance });
    return balance;
  }

  async creditAccount(params: {
    uid: string;
    amount: number;
    type: 'PURCHASE' | 'SUBSCRIPTION' | 'ADMIN_ADJUST' | 'SIGNUP_BONUS';
    reason: string;
    referenceId?: string;
    planName?: string;
  }): Promise<number> {
    const amount = Math.max(0, Math.floor(params.amount));
    if (params.referenceId) {
      const lock = await redisSetNx(`credits:credit_ref:${params.uid}:${params.referenceId}`, { at: new Date().toISOString() });
      if (!lock) {
        return this.getBalance(params.uid);
      }
    }

    const balance = Number(await redisEval<number>(LUA_ATOMIC_ADD, [this.balKey(params.uid)], [amount])) || 0;

    // Reset alert cycles once balance is replenished
    const alertState = (await redisGet<{ lowSentAt?: string; exhaustedSentAt?: string }>(this.alertStateKey(params.uid))) || {};
    if (balance > 0) delete alertState.exhaustedSentAt;
    if (balance > LOW_CREDIT_THRESHOLD) delete alertState.lowSentAt;
    await redisSet(this.alertStateKey(params.uid), alertState);

    const profile = await this.getProfile(params.uid);
    if (profile) {
      profile.tokens = balance;
      if (params.planName) profile.plan = params.planName;
      await redisSet(this.profileKey(params.uid), profile);
    }

    await this.appendLedger({
      id: `led_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      userId: params.uid,
      type: params.type,
      delta: amount,
      balanceAfter: balance,
      reason: params.reason,
      requestId: params.referenceId,
      createdAt: new Date().toISOString(),
    });

    await this.mirrorUserDoc(params.uid, {
      tokens: balance,
      creditBalance: balance,
      ...(params.planName ? { plan: params.planName } : {}),
    });

    return balance;
  }

  async deleteAccountData(uid: string): Promise<void> {
    await redisDel(
      this.balKey(uid),
      this.profileKey(uid),
      this.ledgerKey(uid),
      this.alertStateKey(uid),
      this.prefsKey(uid),
      `email:login_cooldown:${uid}`
    );
    if (canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(adminDb.collection('users').doc(uid).delete(), 1500);
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
  }
}

export const creditLedgerService = new CreditLedgerService();
export const isLedgerRedisReady = () => Boolean(getRedisClient());
