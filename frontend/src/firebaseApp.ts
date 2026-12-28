import { getApps, initializeApp } from 'firebase/app';
import { Auth, inMemoryPersistence, initializeAuth, PopupRedirectResolver } from 'firebase/auth';

// Public identifiers from the Firebase console, not secrets. Set them in frontend/.env.
const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;

let auth: Auth | null = null;

/**
 * The Firebase session is only used to get an ID token for our backend, which
 * issues the app's own login token, so nothing needs to be persisted here.
 */
export function firebaseAuth(popupRedirectResolver?: PopupRedirectResolver): Auth {
  if (auth) return auth;
  if (!apiKey || !projectId) throw new Error('Sign-in is not set up in this build.');
  const app = getApps()[0] ?? initializeApp({ apiKey, projectId, authDomain: `${projectId}.firebaseapp.com` });
  auth = initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver });
  return auth;
}
