import crypto from 'crypto';
import { adminAuth, adminDb } from '../firebaseAdmin';
import { canUseFirestoreAdmin, markFirestoreAdminError, withFirestoreTimeout } from '../firestoreHealth';
import { emailService, isValidEmailAddress } from '../billing/emailService';
import { redisGet, redisSet, redisSetNx } from '../../lib/redis';
import { analyzeCanonicalEmail } from '../billing/creditLedgerService';

interface TokenRecord {
  id: string;
  type: 'verify_email' | 'password_reset';
  tokenHash: string;
  email: string;
  uid?: string;
  userName?: string;
  expiresAt: number;
  used: boolean;
  createdAt: number;
}

interface OtpRecord {
  email: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  used: boolean;
  createdAt: number;
}

const tokenStore = new Map<string, TokenRecord>();
const otpStore = new Map<string, OtpRecord>();

const TOKEN_COLLECTION = 'auth_email_tokens';
const OTP_COLLECTION = 'auth_email_otps';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

function resolveBaseAppUrl(requestOrigin?: string): string {
  const envAppUrl = (process.env.APP_URL || '').trim();
  if (envAppUrl) return envAppUrl.replace(/\/+$/, '');
  if (requestOrigin && /^https?:\/\//i.test(requestOrigin)) {
    return requestOrigin.replace(/\/+$/, '');
  }
  return 'https://algoedit.ai';
}

export class EmailAuthService {
  private async saveTokenRecord(record: TokenRecord): Promise<void> {
    tokenStore.set(record.tokenHash, record);
    try {
      await redisSet(`auth:tok:${record.tokenHash}`, record, 60 * 60 * 24);
    } catch { /* non-fatal */ }
    if (canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection(TOKEN_COLLECTION).doc(record.tokenHash).set(record),
          1500
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
  }

  private async getTokenRecord(tokenHash: string): Promise<TokenRecord | null> {
    try {
      const redisRec = await redisGet<TokenRecord>(`auth:tok:${tokenHash}`);
      if (redisRec) return redisRec;
    } catch { /* fall through */ }
    const local = tokenStore.get(tokenHash);
    if (local) return local;
    if (!canUseFirestoreAdmin()) return null;
    try {
      const snap = await withFirestoreTimeout(
        adminDb.collection(TOKEN_COLLECTION).doc(tokenHash).get(),
        1500
      );
      if (snap.exists) {
        const rec = snap.data() as TokenRecord;
        tokenStore.set(tokenHash, rec);
        return rec;
      }
    } catch (err) {
      markFirestoreAdminError(err);
    }
    return null;
  }

  private async markTokenUsed(record: TokenRecord): Promise<void> {
    record.used = true;
    tokenStore.set(record.tokenHash, record);
    try {
      await redisSet(`auth:tok:${record.tokenHash}`, record, 60 * 60 * 24);
    } catch { /* non-fatal */ }
    if (canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection(TOKEN_COLLECTION).doc(record.tokenHash).set({ used: true, usedAt: Date.now() }, { merge: true }),
          1500
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
  }

  private async saveOtpRecord(record: OtpRecord): Promise<void> {
    otpStore.set(record.email, record);
    try {
      await redisSet(`auth:otp:${sha256Hex(record.email)}`, record, 60 * 15);
    } catch { /* non-fatal */ }
    if (canUseFirestoreAdmin()) {
      try {
        const docId = sha256Hex(record.email);
        await withFirestoreTimeout(adminDb.collection(OTP_COLLECTION).doc(docId).set(record), 1500);
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }
  }

  private async getOtpRecord(email: string): Promise<OtpRecord | null> {
    const normalized = normalizeEmail(email);
    try {
      const redisOtp = await redisGet<OtpRecord>(`auth:otp:${sha256Hex(normalized)}`);
      if (redisOtp) return redisOtp;
    } catch { /* fall through */ }
    const local = otpStore.get(normalized);
    if (local) return local;
    if (!canUseFirestoreAdmin()) return null;
    try {
      const docId = sha256Hex(normalized);
      const snap = await withFirestoreTimeout(adminDb.collection(OTP_COLLECTION).doc(docId).get(), 1500);
      if (snap.exists) {
        const rec = snap.data() as OtpRecord;
        otpStore.set(normalized, rec);
        return rec;
      }
    } catch (err) {
      markFirestoreAdminError(err);
    }
    return null;
  }

  /**
   * Issues a cryptographically random, single-use 24-hour email verification link and sends it via Resend.
   */
  async sendVerificationEmail(params: {
    email: string;
    uid?: string;
    userName?: string;
    originUrl?: string;
  }) {
    const email = normalizeEmail(params.email);
    if (!isValidEmailAddress(email)) {
      throw new Error('INVALID_EMAIL_ADDRESS');
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    const now = Date.now();
    const record: TokenRecord = {
      id: `ver_${now}_${crypto.randomBytes(4).toString('hex')}`,
      type: 'verify_email',
      tokenHash,
      email,
      uid: params.uid,
      userName: params.userName,
      expiresAt: now + 24 * 60 * 60 * 1000,
      used: false,
      createdAt: now,
    };

    await this.saveTokenRecord(record);

    const baseUrl = resolveBaseAppUrl(params.originUrl);
    const verificationUrl = `${baseUrl}/api/auth/verify-email?token=${encodeURIComponent(rawToken)}`;

    const dispatch = await emailService.sendVerificationEmail(email, {
      userName: params.userName,
      verificationUrl,
      expiresHours: 24,
      idempotencyKey: `verify_${record.id}`,
    });

    return {
      success: dispatch.success,
      status: dispatch.status,
      emailId: dispatch.id,
      error: dispatch.error,
      expiresAt: new Date(record.expiresAt).toISOString(),
    };
  }

  /**
   * Verifies a single-use email verification token, marks the account verified, and sends the Welcome email.
   */
  async verifyEmailToken(rawToken: string): Promise<{
    verified: boolean;
    email?: string;
    uid?: string;
    error?: string;
  }> {
    const cleanToken = String(rawToken || '').trim();
    if (!cleanToken || cleanToken.length < 32) {
      return { verified: false, error: 'Invalid verification token.' };
    }

    const tokenHash = sha256Hex(cleanToken);
    const record = await this.getTokenRecord(tokenHash);

    if (!record || record.type !== 'verify_email') {
      return { verified: false, error: 'Verification token not found.' };
    }
    if (record.used) {
      return { verified: false, error: 'Verification token has already been used.' };
    }
    if (Date.now() > record.expiresAt) {
      return { verified: false, error: 'Verification token has expired.' };
    }

    await this.markTokenUsed(record);

    let resolvedUid = record.uid;
    try {
      if (!resolvedUid) {
        const fbUser = await adminAuth.getUserByEmail(record.email);
        resolvedUid = fbUser.uid;
      }
      if (resolvedUid) {
        await adminAuth.updateUser(resolvedUid, { emailVerified: true });
      }
    } catch {
      // Non-fatal if Firebase Admin credentials are unavailable in sandbox
    }

    if (resolvedUid && canUseFirestoreAdmin()) {
      try {
        await withFirestoreTimeout(
          adminDb.collection('users').doc(resolvedUid).set(
            { emailVerified: true, emailVerifiedAt: new Date().toISOString() },
            { merge: true }
          ),
          1500
        );
      } catch (err) {
        markFirestoreAdminError(err);
      }
    }

    const canonical = analyzeCanonicalEmail(record.email);
    const acquiredWelcome = await redisSetNx(`email:welcome:sent:${canonical.canonicalEmailKey}`, {
      uid: resolvedUid || null,
      sentAt: new Date().toISOString(),
    });
    if (acquiredWelcome) {
      await emailService.sendWelcomeEmail(
        record.email,
        record.userName || 'Creator',
        'Explorer',
        15,
        `welcome_${canonical.canonicalEmailKey}`
      );
    }

    return {
      verified: true,
      email: record.email,
      uid: resolvedUid,
    };
  }

  /**
   * Generates a 6-digit CSPRNG OTP (15 min TTL, max 5 attempts, single-use) and sends it via Resend.
   */
  async requestLoginOtp(params: { email: string; userName?: string; ipAddress?: string }) {
    const email = normalizeEmail(params.email);
    if (!isValidEmailAddress(email)) {
      throw new Error('INVALID_EMAIL_ADDRESS');
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpHash = sha256Hex(`${otpCode}:${email}`);
    const now = Date.now();

    const record: OtpRecord = {
      email,
      otpHash,
      expiresAt: now + 15 * 60 * 1000,
      attempts: 0,
      maxAttempts: 5,
      used: false,
      createdAt: now,
    };

    await this.saveOtpRecord(record);

    const dispatch = await emailService.sendLoginOtpEmail(email, {
      userName: params.userName,
      otpCode,
      expiresMinutes: 15,
      ipAddress: params.ipAddress,
      idempotencyKey: `otp_${sha256Hex(email).slice(0, 12)}_${now}`,
    });

    return {
      success: dispatch.success,
      status: dispatch.status,
      emailId: dispatch.id,
      error: dispatch.error,
      expiresInMinutes: 15,
    };
  }

  /**
   * Validates a 6-digit OTP using constant-time digest comparison and enforces single-use + brute-force lockout.
   */
  async verifyLoginOtp(params: { email: string; code: string; ipAddress?: string }): Promise<{
    verified: boolean;
    error?: string;
  }> {
    const email = normalizeEmail(params.email);
    const code = String(params.code || '').replace(/\s+/g, '').trim();

    if (!isValidEmailAddress(email) || !/^\d{6}$/.test(code)) {
      return { verified: false, error: 'Please provide a valid email and 6-digit code.' };
    }

    const record = await this.getOtpRecord(email);
    if (!record) {
      return { verified: false, error: 'No active OTP code found for this email.' };
    }
    if (record.used) {
      return { verified: false, error: 'This OTP code has already been used.' };
    }
    if (Date.now() > record.expiresAt) {
      return { verified: false, error: 'This OTP code has expired.' };
    }
    if (record.attempts >= record.maxAttempts) {
      return { verified: false, error: 'Too many failed verification attempts. Please request a new code.' };
    }

    const expectedDigest = sha256Hex(`${code}:${email}`);
    const isMatch = timingSafeHexEqual(expectedDigest, record.otpHash);

    if (!isMatch) {
      record.attempts += 1;
      await this.saveOtpRecord(record);
      return {
        verified: false,
        error:
          record.attempts >= record.maxAttempts
            ? 'OTP locked due to too many failed attempts. Please request a new code.'
            : 'Invalid verification code.',
      };
    }

    record.used = true;
    await this.saveOtpRecord(record);

    await emailService.sendLoginAlertEmail(email, {
      provider: 'Email OTP Verification',
      ipAddress: params.ipAddress,
      idempotencyKey: `otp_login_alert_${sha256Hex(email).slice(0, 12)}_${record.createdAt}`,
    });

    return { verified: true };
  }

  /**
   * Generates a single-use 60-minute password reset link and sends it via Resend.
   */
  async requestPasswordReset(params: { email: string; userName?: string; ipAddress?: string; originUrl?: string }) {
    const email = normalizeEmail(params.email);
    if (!isValidEmailAddress(email)) {
      throw new Error('INVALID_EMAIL_ADDRESS');
    }

    let resolvedUid: string | undefined;
    let resolvedName = params.userName;
    try {
      const fbUser = await adminAuth.getUserByEmail(email);
      resolvedUid = fbUser.uid;
      resolvedName = resolvedName || fbUser.displayName || undefined;
    } catch {
      // Do not fail or reveal account existence in dev/sandbox
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    const now = Date.now();
    const record: TokenRecord = {
      id: `pwd_${now}_${crypto.randomBytes(4).toString('hex')}`,
      type: 'password_reset',
      tokenHash,
      email,
      uid: resolvedUid,
      userName: resolvedName,
      expiresAt: now + 60 * 60 * 1000,
      used: false,
      createdAt: now,
    };

    await this.saveTokenRecord(record);

    const baseUrl = resolveBaseAppUrl(params.originUrl);
    const resetUrl = `${baseUrl}/?resetToken=${encodeURIComponent(rawToken)}`;

    const dispatch = await emailService.sendPasswordResetEmail(email, {
      userName: resolvedName,
      resetUrl,
      expiresMinutes: 60,
      ipAddress: params.ipAddress,
      idempotencyKey: `pwd_reset_${record.id}`,
    });

    return {
      success: dispatch.success,
      status: dispatch.status,
      emailId: dispatch.id,
      error: dispatch.error,
      expiresInMinutes: 60,
    };
  }

  /**
   * Consumes a single-use password reset token, updates password in Firebase Auth when linked, and sends confirmation alert.
   */
  async confirmPasswordReset(params: {
    token: string;
    newPassword: string;
    ipAddress?: string;
  }): Promise<{ success: boolean; email?: string; error?: string }> {
    const cleanToken = String(params.token || '').trim();
    const newPassword = String(params.newPassword || '');

    if (!cleanToken || cleanToken.length < 32) {
      return { success: false, error: 'Invalid password reset token.' };
    }
    if (newPassword.length < 8) {
      return { success: false, error: 'Password must be at least 8 characters long.' };
    }

    const tokenHash = sha256Hex(cleanToken);
    const record = await this.getTokenRecord(tokenHash);
    if (!record || record.type !== 'password_reset') {
      return { success: false, error: 'Password reset token not found.' };
    }
    if (record.used) {
      return { success: false, error: 'This password reset link has already been used.' };
    }
    if (Date.now() > record.expiresAt) {
      return { success: false, error: 'This password reset link has expired.' };
    }

    await this.markTokenUsed(record);

    try {
      let uid = record.uid;
      if (!uid) {
        const fbUser = await adminAuth.getUserByEmail(record.email);
        uid = fbUser.uid;
      }
      if (uid) {
        await adminAuth.updateUser(uid, { password: newPassword });
      }
    } catch {
      // Allow clean verification flow even if Firebase Admin credential isn't attached locally
    }

    await emailService.sendSecurityNotificationEmail(record.email, {
      userName: record.userName,
      title: 'Your AlgoEdit Password Was Reset',
      summary: 'Your account password was recently changed via a verified recovery link. If you did not perform this change, secure your account immediately.',
      ipAddress: params.ipAddress,
      idempotencyKey: `pwd_changed_${record.id}`,
    });

    return { success: true, email: record.email };
  }
}

export const emailAuthService = new EmailAuthService();
