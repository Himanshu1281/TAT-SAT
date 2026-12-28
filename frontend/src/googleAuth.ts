import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { GoogleAuthProvider, inMemoryPersistence, initializeAuth, signInWithCredential } from 'firebase/auth';
import { getFirebaseApp } from './firebaseApp';

// The Firebase session is only used to get an ID token for our backend, which
// issues the app's own login token, so nothing needs to be persisted here.
let auth: ReturnType<typeof initializeAuth> | null = null;

function setup() {
  if (auth) return auth;
  auth = initializeAuth(getFirebaseApp(), { persistence: inMemoryPersistence });
  GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
  return auth;
}

/** Opens Google sign-in. Returns a Firebase ID token, or null if the user cancelled. */
export async function getFirebaseIdToken(): Promise<string | null> {
  const firebaseAuth = setup();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return null;
  const googleToken = response.data.idToken;
  if (!googleToken) throw new Error('Google sign-in failed. Please try again.');
  const result = await signInWithCredential(firebaseAuth, GoogleAuthProvider.credential(googleToken));
  return result.user.getIdToken();
}

/** Forgets the chosen Google account so the next sign-in shows the account chooser. */
export async function signOutGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch { /* not signed in with Google on this device */ }
}
