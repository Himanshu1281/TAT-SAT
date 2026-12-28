import * as Apple from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { OAuthProvider, signInWithCredential } from 'firebase/auth';
import type { AppleSignIn } from './appleAuth';
import { firebaseAuth } from './firebaseApp';

const cancelled = (e: any) => e?.code === 'ERR_REQUEST_CANCELED';

/** Opens Sign in with Apple. Returns a Firebase ID token, or null if the user cancelled. */
export async function getAppleSignIn(): Promise<AppleSignIn | null> {
  // Apple signs the hash; Firebase checks it against the original, so a stolen token cannot be reused
  const nonce = Crypto.randomUUID();
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let credential: Apple.AppleAuthenticationCredential;
  try {
    credential = await Apple.signInAsync({
      requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
      nonce: hash,
    });
  } catch (e) {
    if (cancelled(e)) return null;
    throw new Error('Apple sign-in failed. Please try again.');
  }
  if (!credential.identityToken) throw new Error('Apple sign-in failed. Please try again.');
  const result = await signInWithCredential(
    firebaseAuth(),
    new OAuthProvider('apple.com').credential({ idToken: credential.identityToken, rawNonce: nonce }),
  );
  const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
  return { idToken: await result.user.getIdToken(), name: name || undefined };
}

/** Asks Apple to confirm it is the same person. Returns null if they cancelled. */
export async function getAppleCode(): Promise<string | null | undefined> {
  try {
    return (await Apple.signInAsync()).authorizationCode ?? undefined;
  } catch (e) {
    if (cancelled(e)) return null;
    return undefined; // the account can still be deleted
  }
}
