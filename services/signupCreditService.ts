import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { SIGNUP_BONUS_TOKENS } from '../constants';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface EmailIdentityAnalysis {
  rawEmail: string;
  normalizedEmail: string;
  localPart: string;
  domain: string;
  canonicalLocalPart: string;
  canonicalDomain: string;
  canonicalEmail: string;
  canonicalEmailKey: string;
  providerFamily: string;
  aliasDetected: boolean;
  isValidSyntax: boolean;
  candidateEmails: string[];
}

export interface EmailDatabaseCheckResult {
  exists: boolean;
  reason: 'registry' | 'users_canonical' | 'users_exact' | 'new';
  analysis: EmailIdentityAnalysis;
}

export interface SignupCreditProvisionResult {
  isNewUserDoc: boolean;
  isNewEmailInDb: boolean;
  grantedCredits: number;
  totalTokens: number;
  emailAnalysis: EmailIdentityAnalysis;
}

const EMAIL_SYNTAX_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PLUS_TAG_PROVIDERS = new Set<string>([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'icloud.com',
  'me.com',
  'mac.com',
  'yahoo.com',
  'ymail.com',
  'fastmail.com',
  'fastmail.fm',
]);

function deterministicSha256Fallback(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

async function computeCanonicalEmailKey(canonicalEmail: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(canonicalEmail);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `email_${hex.slice(0, 48)}`;
    }
  } catch {
    // Fallback below
  }
  return `email_${deterministicSha256Fallback(canonicalEmail).slice(0, 48)}`;
}

/**
 * Analyzes an email ID into its canonical inbox identity to detect duplicates,
 * dot-tricks (Gmail), +subaddress aliases, and domain equivalents (googlemail -> gmail).
 */
export async function analyzeEmailIdentity(rawEmail: string): Promise<EmailIdentityAnalysis> {
  const trimmed = (rawEmail || '').trim();
  const normalizedEmail = trimmed.toLowerCase();
  const isValidSyntax = EMAIL_SYNTAX_REGEX.test(normalizedEmail);

  const atIndex = normalizedEmail.lastIndexOf('@');
  const localPart = atIndex > 0 ? normalizedEmail.slice(0, atIndex) : normalizedEmail;
  const domain = atIndex > 0 ? normalizedEmail.slice(atIndex + 1) : '';

  let canonicalDomain = domain;
  if (canonicalDomain === 'googlemail.com') {
    canonicalDomain = 'gmail.com';
  }

  let canonicalLocalPart = localPart;
  if (PLUS_TAG_PROVIDERS.has(canonicalDomain) || PLUS_TAG_PROVIDERS.has(domain)) {
    const plusIndex = canonicalLocalPart.indexOf('+');
    if (plusIndex > 0) {
      canonicalLocalPart = canonicalLocalPart.slice(0, plusIndex);
    }
  }

  if (canonicalDomain === 'gmail.com') {
    canonicalLocalPart = canonicalLocalPart.replace(/\./g, '');
  }

  const canonicalEmail = canonicalDomain
    ? `${canonicalLocalPart}@${canonicalDomain}`
    : normalizedEmail;

  const providerFamily =
    canonicalDomain === 'gmail.com'
      ? 'google'
      : canonicalDomain === 'outlook.com' ||
          canonicalDomain === 'hotmail.com' ||
          canonicalDomain === 'live.com' ||
          canonicalDomain === 'msn.com'
        ? 'microsoft'
        : canonicalDomain === 'proton.me' ||
            canonicalDomain === 'protonmail.com' ||
            canonicalDomain === 'pm.me'
          ? 'proton'
          : canonicalDomain === 'icloud.com' ||
              canonicalDomain === 'me.com' ||
              canonicalDomain === 'mac.com'
            ? 'apple'
            : canonicalDomain === 'yahoo.com' || canonicalDomain === 'ymail.com'
              ? 'yahoo'
              : 'standard';

  const aliasDetected = canonicalEmail !== normalizedEmail;
  const canonicalEmailKey = await computeCanonicalEmailKey(canonicalEmail);

  const candidateSet = new Set<string>();
  if (trimmed) candidateSet.add(trimmed);
  if (normalizedEmail) candidateSet.add(normalizedEmail);
  if (canonicalEmail) candidateSet.add(canonicalEmail);
  if (canonicalDomain === 'gmail.com') {
    candidateSet.add(`${canonicalLocalPart}@googlemail.com`);
  }

  return {
    rawEmail: trimmed,
    normalizedEmail,
    localPart,
    domain,
    canonicalLocalPart,
    canonicalDomain,
    canonicalEmail,
    canonicalEmailKey,
    providerFamily,
    aliasDetected,
    isValidSyntax,
    candidateEmails: Array.from(candidateSet).slice(0, 10),
  };
}

/**
 * Checks Firestore (both the immutable OTP registry and legacy users documents)
 * to determine whether the analyzed email ID already exists in the database.
 */
export async function checkEmailExistsInDatabase(
  rawEmail: string
): Promise<EmailDatabaseCheckResult> {
  const analysis = await analyzeEmailIdentity(rawEmail);
  const registryPath = `signup_email_registry/${analysis.canonicalEmailKey}`;

  try {
    const registrySnap = await getDoc(doc(db, 'signup_email_registry', analysis.canonicalEmailKey));
    if (registrySnap.exists()) {
      return { exists: true, reason: 'registry', analysis };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, registryPath);
  }

  try {
    const canonicalUserSnap = await getDocs(
      query(
        collection(db, 'users'),
        where('canonicalEmail', '==', analysis.canonicalEmail),
        limit(1)
      )
    );
    if (!canonicalUserSnap.empty) {
      return { exists: true, reason: 'users_canonical', analysis };
    }

    if (analysis.candidateEmails.length > 0) {
      const exactUserSnap = await getDocs(
        query(
          collection(db, 'users'),
          where('email', 'in', analysis.candidateEmails),
          limit(1)
        )
      );
      if (!exactUserSnap.empty) {
        return { exists: true, reason: 'users_exact', analysis };
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  return { exists: false, reason: 'new', analysis };
}

/**
 * OTP-style one-time sign-up credit allocator:
 * - Grants 15 credits ONLY if the user's analyzed email ID has never been stored in the database.
 * - Signing out and signing back in (or recreating/re-registering the same or aliased email ID)
 *   grants 0 credits.
 */
export async function provisionUserWithOneTimeSignupCredits(
  firebaseUser: FirebaseUser,
  options?: { displayName?: string; providerId?: string }
): Promise<SignupCreditProvisionResult> {
  const emailToAnalyze = firebaseUser.email || `${firebaseUser.uid}@no-email.local`;
  const emailAnalysis = await analyzeEmailIdentity(emailToAnalyze);
  const userDocRef = doc(db, 'users', firebaseUser.uid);
  const registryRef = doc(db, 'signup_email_registry', emailAnalysis.canonicalEmailKey);
  const resolvedName = options?.displayName || firebaseUser.displayName || 'Neural Entity';
  const resolvedProvider =
    options?.providerId || firebaseUser.providerData?.[0]?.providerId || 'password';

  let existingUserSnap;
  try {
    existingUserSnap = await getDoc(userDocRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
    throw err;
  }

  if (existingUserSnap.exists()) {
    const existingData = existingUserSnap.data();

    try {
      const registrySnap = await getDoc(registryRef);
      if (!registrySnap.exists()) {
        await setDoc(registryRef, {
          canonicalEmail: emailAnalysis.canonicalEmail,
          emailHash: emailAnalysis.canonicalEmailKey,
          firstUid: firebaseUser.uid,
          providerId: resolvedProvider,
          aliasDetected: emailAnalysis.aliasDetected,
          otpBonusClaimed: true,
          creditsGranted: 0,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal if registry backfill fails due to an existing concurrent write
    }

    return {
      isNewUserDoc: false,
      isNewEmailInDb: false,
      grantedCredits: 0,
      totalTokens: typeof existingData.tokens === 'number' ? existingData.tokens : 0,
      emailAnalysis,
    };
  }

  let legacyEmailExists = false;
  try {
    const canonicalUserSnap = await getDocs(
      query(
        collection(db, 'users'),
        where('canonicalEmail', '==', emailAnalysis.canonicalEmail),
        limit(1)
      )
    );
    if (!canonicalUserSnap.empty) {
      legacyEmailExists = true;
    } else if (emailAnalysis.candidateEmails.length > 0) {
      const exactUserSnap = await getDocs(
        query(
          collection(db, 'users'),
          where('email', 'in', emailAnalysis.candidateEmails),
          limit(1)
        )
      );
      legacyEmailExists = !exactUserSnap.empty;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  let txResult: {
    isNewUserDoc: boolean;
    isNewEmailInDb: boolean;
    grantedCredits: number;
    totalTokens: number;
  };

  try {
    txResult = await runTransaction(db, async (tx) => {
      const txUserSnap = await tx.get(userDocRef);
      if (txUserSnap.exists()) {
        const existingData = txUserSnap.data();
        return {
          isNewUserDoc: false,
          isNewEmailInDb: false,
          grantedCredits: 0,
          totalTokens: typeof existingData.tokens === 'number' ? existingData.tokens : 0,
        };
      }

      const txRegistrySnap = await tx.get(registryRef);
      const emailAlreadyExistsInDb = txRegistrySnap.exists() || legacyEmailExists;
      const grantedCredits = emailAlreadyExistsInDb ? 0 : SIGNUP_BONUS_TOKENS;

      tx.set(userDocRef, {
        uid: firebaseUser.uid,
        name: resolvedName,
        email: firebaseUser.email || emailAnalysis.normalizedEmail,
        canonicalEmail: emailAnalysis.canonicalEmail,
        canonicalEmailKey: emailAnalysis.canonicalEmailKey,
        photoURL: firebaseUser.photoURL || '',
        tokens: grantedCredits,
        creatorTier: 'Explorer',
        joinedAt: serverTimestamp(),
        stats: {
          totalGenerations: 0,
          totalProjects: 0,
        },
        bonusesReceived: { signup: grantedCredits > 0 },
      });

      if (!txRegistrySnap.exists()) {
        tx.set(registryRef, {
          canonicalEmail: emailAnalysis.canonicalEmail,
          emailHash: emailAnalysis.canonicalEmailKey,
          firstUid: firebaseUser.uid,
          providerId: resolvedProvider,
          aliasDetected: emailAnalysis.aliasDetected,
          otpBonusClaimed: true,
          creditsGranted: grantedCredits,
          createdAt: serverTimestamp(),
        });
      }

      return {
        isNewUserDoc: true,
        isNewEmailInDb: !emailAlreadyExistsInDb,
        grantedCredits,
        totalTokens: grantedCredits,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
    throw err;
  }

  if (txResult.isNewUserDoc) {
    try {
      const welcomeNotifRef = doc(collection(db, 'users', firebaseUser.uid, 'notifications'));
      await setDoc(welcomeNotifRef, {
        title: txResult.grantedCredits > 0 ? 'System Initialized' : 'Account Linked',
        desc:
          txResult.grantedCredits > 0
            ? `Welcome to Algoedit. You received ${txResult.grantedCredits} one-time sign-up credits — your neural workspace is ready.`
            : 'Welcome back to Algoedit. Sign-up credits were previously claimed for this email address.',
        icon: 'sparkles',
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Notification creation failure should not block authentication
    }
  }

  return {
    ...txResult,
    emailAnalysis,
  };
}
