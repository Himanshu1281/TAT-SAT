// Sign in with Apple is offered on iPhone only; see appleAuth.ios.ts.

export type AppleSignIn = { idToken: string; name?: string };

export async function getAppleSignIn(): Promise<AppleSignIn | null> { return null; }

/** Undefined: there is nothing to confirm on this device. */
export async function getAppleCode(): Promise<string | null | undefined> { return undefined; }
