import { AuthCredential, linkWithCredential } from 'firebase/auth';
import { auth } from '../services/firebase';
import { User } from '../types';

// Legacy credential decoder helper preserved for backwards compatibility
export const decodeCredential = (credential: string): Omit<User, 'tokens' | 'walletBalanceUSD' | 'bonusesReceived'> => {
  try {
    const payload = credential.split('.')[1];
    const decodedPayload = atob(payload);
    const parsedPayload = JSON.parse(decodedPayload);

    return {
      name: parsedPayload.name,
      email: parsedPayload.email,
      picture: parsedPayload.picture,
    };
  } catch (error) {
    console.error("Failed to decode credential:", error);
    throw new Error("Invalid credential");
  }
};

export async function getCurrentIdToken(forceRefresh: boolean = false): Promise<string | null> {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) return null;
    return await currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function getFirebaseAuthHeaders(extraHeaders?: Record<string, string>, forceRefresh: boolean = false): Promise<Record<string, string>> {
  const token = await getCurrentIdToken(forceRefresh);
  const headers: Record<string, string> = { ...(extraHeaders || {}) };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Fetch wrapper that automatically attaches the Firebase Bearer ID token
 * and retries once with a forced token refresh if the backend returns 401.
 */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const token = await getCurrentIdToken(false);
  const mergedHeaders = new Headers(init.headers || {});
  if (token && !mergedHeaders.has('Authorization')) {
    mergedHeaders.set('Authorization', `Bearer ${token}`);
  }

  let response = await fetch(input, { ...init, headers: mergedHeaders });
  if (response.status === 401 && auth.currentUser) {
    const refreshedToken = await getCurrentIdToken(true);
    if (refreshedToken) {
      const retryHeaders = new Headers(init.headers || {});
      retryHeaders.set('Authorization', `Bearer ${refreshedToken}`);
      response = await fetch(input, { ...init, headers: retryHeaders });
    }
  }
  return response;
}

export async function linkPendingFirebaseCredential(credential: AuthCredential): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  await linkWithCredential(user, credential);
  return true;
}

export function formatFirebaseAuthError(error: any, fallback = 'Authentication failed. Please try again.'): string {
  const code = String(error?.code || '');
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. If you previously used Google Sign-In or have not registered in AlgoEdit yet, continue with Google or create a new account.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Firebase sign-in yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication for algoedit2026 yet.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful attempts. Please wait a moment and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    default:
      return error?.message || fallback;
  }
}
