import { getApps, initializeApp } from 'firebase/app';

// Public identifiers from the Firebase console, not secrets. Set them in frontend/.env.
const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;

export function getFirebaseApp() {
  if (!apiKey || !projectId) throw new Error('Google sign-in is not set up in this build.');
  return getApps()[0] ?? initializeApp({ apiKey, projectId, authDomain: `${projectId}.firebaseapp.com` });
}
