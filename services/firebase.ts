import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getAnalytics, isSupported as isAnalyticsSupported, Analytics } from 'firebase/analytics';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import defaultFirebaseConfig from '../firebase-applet-config.json';

const clientEnv: Record<string, string | undefined> =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as unknown as Record<string, string | undefined>)
    : {};
const useEnvFirebaseConfig = Boolean(
  clientEnv.VITE_FIREBASE_API_KEY &&
  clientEnv.VITE_FIREBASE_PROJECT_ID &&
  clientEnv.VITE_FIREBASE_APP_ID
);

const firebaseConfig = useEnvFirebaseConfig
  ? {
      apiKey: clientEnv.VITE_FIREBASE_API_KEY!,
      authDomain: clientEnv.VITE_FIREBASE_AUTH_DOMAIN || `${clientEnv.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: clientEnv.VITE_FIREBASE_PROJECT_ID!,
      storageBucket: clientEnv.VITE_FIREBASE_STORAGE_BUCKET || `${clientEnv.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
      messagingSenderId: clientEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: clientEnv.VITE_FIREBASE_APP_ID!,
      measurementId: clientEnv.VITE_FIREBASE_MEASUREMENT_ID,
      firestoreDatabaseId:
        clientEnv.VITE_FIREBASE_DATABASE_ID ||
        (clientEnv.VITE_FIREBASE_PROJECT_ID === defaultFirebaseConfig.projectId
          ? defaultFirebaseConfig.firestoreDatabaseId
          : undefined),
    }
  : defaultFirebaseConfig;

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

function createFirestoreClient(): Firestore {
  const rawDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
  const dbId = rawDbId && rawDbId !== '(default)' ? rawDbId : undefined;
  if (typeof window === 'undefined') {
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      dbId
    );
  } catch {
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const storage = getStorage(app);

// Explicitly persist Firebase Auth sessions across reloads in browser environments
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to SDK default persistence if storage is restricted in the browser context
  });
}

// Safely initialize Firebase Analytics only when supported in the browser
export let analytics: Analytics | null = null;
if (typeof window !== 'undefined' && (firebaseConfig as { measurementId?: string }).measurementId) {
  isAnalyticsSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      analytics = null;
    });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function probeFirestoreRestReachability(): Promise<'reachable' | 'config_error' | 'network_error'> {
  const rawDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
  const dbSegment = rawDbId && rawDbId.trim() ? rawDbId.trim() : '(default)';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(dbSegment)}/documents/test/connection?key=${encodeURIComponent(
      firebaseConfig.apiKey
    )}`;
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    // 200 or 404 proves the project, database ID, API key, and security rules are reachable.
    if (res.status === 200 || res.status === 404) {
      return 'reachable';
    }
    return 'config_error';
  } catch {
    return 'network_error';
  } finally {
    clearTimeout(timeoutId);
  }
}

// Connectivity Test (auto-detect transport + warm retry + REST verification)
async function testConnection() {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          const probeResult = await probeFirestoreRestReachability();
          if (probeResult === 'reachable') {
            console.warn(
              'Firestore streaming connection timed out transiently, but the database endpoint is reachable and configured correctly.'
            );
          } else {
            console.error('Please check your Firebase configuration.');
          }
        }
      }
    }
  }
}
if (typeof window !== 'undefined') {
  setTimeout(() => {
    void testConnection();
  }, 0);
}
