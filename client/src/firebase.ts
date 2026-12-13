import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyA9J_RtKASWKd-V6j0Bmnrv1RLRQQgTza4',
  authDomain: 'studyvault-93235.firebaseapp.com',
  projectId: 'studyvault-93235',
  storageBucket: 'studyvault-93235.firebasestorage.app',
  messagingSenderId: '170009591896',
  appId: '1:170009591896:web:a0d8f5384d189066be4a2d',
  measurementId: 'G-68NF03Y1W2',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const firestoreDb = getFirestore(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let analyticsInstance: Analytics | null = null;
isSupported()
  .then((supported) => {
    if (supported) {
      analyticsInstance = getAnalytics(firebaseApp);
    }
  })
  .catch(() => {
    analyticsInstance = null;
  });

export function trackEvent(name: string, params?: Record<string, string | number | boolean>) {
  if (analyticsInstance) {
    try {
      logEvent(analyticsInstance, name, params);
    } catch {
      // ignore analytics errors
    }
  }
}

export async function signInWithFirebaseGoogle() {
  const result = await signInWithPopup(firebaseAuth, googleProvider);
  const fbUser = result.user;
  if (!fbUser.email) {
    throw new Error('Google account did not return an email address.');
  }
  return {
    email: fbUser.email,
    fullName: fbUser.displayName || fbUser.email.split('@')[0],
    avatarUrl: fbUser.photoURL || '',
  };
}

export async function signInWithFirebaseGoogleRedirect() {
  await signInWithRedirect(firebaseAuth, googleProvider);
}

export async function consumeFirebaseGoogleRedirect() {
  const result = await getRedirectResult(firebaseAuth);
  if (!result?.user?.email) return null;
  return {
    email: result.user.email,
    fullName: result.user.displayName || result.user.email.split('@')[0],
    avatarUrl: result.user.photoURL || '',
  };
}

export async function signOutFirebase() {
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore
  }
}

export interface VaultBackup {
  subjects: Array<{
    name: string;
    code: string;
    semester: number;
    color: string;
    description: string;
    units: Array<{ unitNumber: number; title: string; isCompleted: boolean }>;
  }>;
  exams: Array<{
    title: string;
    subjectName: string;
    examDate: string;
    examType: string;
  }>;
  updatedAt: string;
}

function backupKey(email: string) {
  return `studyvault_backup_${email.trim().toLowerCase()}`;
}

export async function saveUserVaultBackup(email: string, data: VaultBackup) {
  const key = backupKey(email);
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
  try {
    await setDoc(doc(firestoreDb, 'studyvault_backups', email.trim().toLowerCase()), data, { merge: true });
  } catch {
    // Firestore may not be enabled or rules may restrict unauthenticated writes
  }
}

export async function loadUserVaultBackup(email: string): Promise<VaultBackup | null> {
  const key = backupKey(email);
  try {
    const snap = await getDoc(doc(firestoreDb, 'studyvault_backups', email.trim().toLowerCase()));
    if (snap.exists()) {
      const cloud = snap.data() as VaultBackup;
      localStorage.setItem(key, JSON.stringify(cloud));
      return cloud;
    }
  } catch {
    // fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as VaultBackup) : null;
  } catch {
    return null;
  }
}
