import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api, loadToken, setToken, wakeServer } from '../api/client';
import { getAppleCode, getAppleSignIn } from '../appleAuth';
import { getFirebaseIdToken, signOutGoogle } from '../googleAuth';

async function registerForPush(userId: string) {
  if (Platform.OS === 'web') return;
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const tokenResp = await Notifications.getDevicePushTokenAsync();
    await api.post('/register-push', {
      user_id: userId,
      platform: Platform.OS,
      device_token: tokenResp.data,
    }, { repeatable: true });
  } catch { /* silent — push is best-effort */ }
}

/** Stops notifications for this account on this phone. Gives up quickly so it cannot hold up logging out. */
async function unregisterFromPush() {
  if (Platform.OS === 'web') return;
  const unregister = async () => {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') return;
      const tokenResp = await Notifications.getDevicePushTokenAsync();
      await api.post('/unregister-push', { device_token: tokenResp.data }, { repeatable: true });
    } catch { /* silent — push is best-effort */ }
  };
  await Promise.race([unregister(), new Promise((resolve) => setTimeout(resolve, 4000))]);
}

export type User = {
  id: string;
  identifier: string;
  email?: string | null;
  phone?: string | null;
  name?: string;
  age?: number | null;
  sex?: string | null;
  gender?: string | null;
  state?: string | null;
  nationality?: string | null;
  avatar?: string | null;
  onboarded?: boolean;
  uses_apple?: boolean;
  streak?: number;
};

type Ctx = {
  user: User | null;
  loading: boolean;
  /** `onConnecting` runs once Google is done and our server is being contacted. */
  signInWithGoogle: (onConnecting?: () => void) => Promise<{ is_new: boolean } | null>;
  signInWithApple: (onConnecting?: () => void) => Promise<{ is_new: boolean } | null>;
  updateProfile: (u: Partial<User>) => Promise<User>;
  logout: () => Promise<void>;
  /** False if the user changed their mind at Apple's confirmation. */
  deleteMyAccount: () => Promise<boolean>;
  refresh: () => Promise<void>;
};

const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const t = await loadToken();
      if (!t) { setUser(null); return; }
      const me = await api.get('/auth/me');
      setUser(me);
      if (me?.id) registerForPush(me.id);
    } catch (e: any) {
      // Only a rejected token ends the session; an outage must not log people out.
      if (e?.status === 401) await setToken(null);
      setUser(null);
    }
  }, []);

  // Wake the server as soon as the app is opened, so it is ready by the time it is needed.
  useEffect(() => {
    wakeServer();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') wakeServer(); });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    (async () => {
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const startSession = async (idToken: string, name?: string) => {
    const res = await api.post('/auth/firebase', { id_token: idToken, name }, { repeatable: true });
    await setToken(res.token);
    if (res.user?.id) registerForPush(res.user.id);
    setUser(res.user);
    return { is_new: !!res.is_new };
  };

  const signInWithGoogle = async (onConnecting?: () => void) => {
    const idToken = await getFirebaseIdToken();
    if (!idToken) return null;
    onConnecting?.();
    return startSession(idToken);
  };

  const signInWithApple = async (onConnecting?: () => void) => {
    const result = await getAppleSignIn();
    if (!result) return null;
    onConnecting?.();
    return startSession(result.idToken, result.name);
  };

  const updateProfile = async (u: Partial<User>) => {
    const updated = await api.put('/profile', u);
    setUser(updated);
    return updated;
  };

  const logout = async () => {
    await unregisterFromPush();
    await signOutGoogle();
    await setToken(null);
    setUser(null);
  };

  const deleteMyAccount = async () => {
    // Apple asks the user once more, which lets our server end Sign in with Apple as well
    const code = user?.uses_apple ? await getAppleCode() : undefined;
    if (code === null) return false;
    await api.del('/account', code ? { apple_code: code } : undefined);
    await logout();
    return true;
  };

  return (
    <AuthCtx.Provider value={{ user, loading, signInWithGoogle, signInWithApple, updateProfile, logout, deleteMyAccount, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}
