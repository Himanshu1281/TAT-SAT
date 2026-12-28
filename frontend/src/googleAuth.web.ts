import {
  browserPopupRedirectResolver, GoogleAuthProvider, inMemoryPersistence, initializeAuth, signInWithPopup,
} from 'firebase/auth';
import { getFirebaseApp } from './firebaseApp';

let auth: ReturnType<typeof initializeAuth> | null = null;

/** Opens Google sign-in. Returns a Firebase ID token, or null if the user cancelled. */
export async function getFirebaseIdToken(): Promise<string | null> {
  auth ??= initializeAuth(getFirebaseApp(), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, provider);
    return await result.user.getIdToken();
  } catch (e: any) {
    if (e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request') return null;
    throw e;
  }
}

export async function signOutGoogle(): Promise<void> {}
