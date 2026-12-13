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
