import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize firebase admin application
const app = getApps().length === 0
  ? initializeApp({
      projectId: firebaseConfig.projectId,
    })
  : getApp();

const rawDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
const dbId = rawDbId && rawDbId.trim() && rawDbId.trim() !== '(default)' ? rawDbId.trim() : undefined;

export const adminDb = dbId ? getFirestore(app, dbId) : getFirestore(app);
export const adminAuth = getAuth(app);
