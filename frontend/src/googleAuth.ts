import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { firebaseAuth } from './firebaseApp';

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

/** iPhones need a Google client of their own; app.config.js sets up the rest of it. */
export const googleAvailable = Platform.OS !== 'ios' || !!iosClientId;

if (googleAvailable) GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, iosClientId });

/** Opens Google sign-in. Returns a Firebase ID token, or null if the user cancelled. */
export async function getFirebaseIdToken(): Promise<string | null> {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return null;
  const googleToken = response.data.idToken;
  if (!googleToken) throw new Error('Google sign-in failed. Please try again.');
  const result = await signInWithCredential(firebaseAuth(), GoogleAuthProvider.credential(googleToken));
  return result.user.getIdToken();
}

/** Forgets the chosen Google account so the next sign-in shows the account chooser. */
export async function signOutGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch { /* not signed in with Google on this device */ }
}
