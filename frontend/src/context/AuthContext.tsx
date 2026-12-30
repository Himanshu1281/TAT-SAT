import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api, forgetUser, keepUser, loadToken, prepareOffline, savedUser, setToken, sync, wakeServer } from '../api/client';
import { isOffline, useConnection, useNews } from '../offline/connection';
import { getAppleCode, getAppleSignIn } from '../appleAuth';
import { getFirebaseIdToken, signOutGoogle } from '../googleAuth';

const RETRY_MS = 20_000;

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
  hide_name?: boolean;
  uses_apple?: boolean;
  streak?: number;
};

/** Details that can be removed again. */
export type Clearable = 'phone' | 'age' | 'sex' | 'gender' | 'state' | 'nationality';

type Ctx = {
  user: User | null;
  loading: boolean;
  /** `onConnecting` runs once Google is done and our server is being contacted. */
  signInWithGoogle: (onConnecting?: () => void) => Promise<{ is_new: boolean } | null>;
  signInWithApple: (onConnecting?: () => void) => Promise<{ is_new: boolean } | null>;
  updateProfile: (u: Partial<User> & { clear?: Clearable[] }) => Promise<User>;
  logout: () => Promise<void>;
  /** False if the user changed their mind at Apple's confirmation. */
  deleteMyAccount: () => Promise<boolean>;
  refresh: () => Promise<void>;
};

const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { offline, waiting } = useConnection();
  // Set while offline: the account is checked again once the server can be reached
  const checkUser = useRef(false);
  useEffect(() => { if (offline) checkUser.current = true; }, [offline]);

  const refresh = useCallback(async () => {
    const t = await loadToken();
    if (!t) { await forgetUser({ unsent: false }); setUser(null); return; }
    // Open straight away as the person who last signed in, then check with the server
    const saved = await savedUser();
    if (saved) { await keepUser(saved); setUser((now) => now ?? saved); setLoading(false); }
    try {
      const me = await api.get('/auth/me');
      if (await loadToken() !== t) return; // signed out or changed account meanwhile
      await keepUser(me);
      setUser(me);
      sync().then(prepareOffline);
      registerForPush(me.id);
    } catch (e: any) {
      // Only a rejected token ends the session; an outage must not log people out.
      if (e?.status !== 401) return;
      if (await loadToken() !== t) return;
      await setToken(null);
      await forgetUser({ unsent: false });
      setUser(null);
    }
  }, []);
  useNews(() => { if (checkUser.current) { checkUser.current = false; refresh(); } });

  // Wake the server as soon as the app is opened, so it is ready by the time it is needed.
  useEffect(() => {
    wakeServer();
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      if (isOffline()) sync(); else wakeServer().then(sync);
    });
    return () => sub.remove();
  }, []);

  // Keep looking for a connection while something depends on it
  useEffect(() => {
    if (!offline && !waiting) return;
    const timer = setInterval(() => { if (AppState.currentState === 'active') sync(); }, RETRY_MS);
    return () => clearInterval(timer);
  }, [offline, waiting]);

  useEffect(() => {
    (async () => {
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const startSession = async (idToken: string, name?: string) => {
    const res = await api.post('/auth/firebase', { id_token: idToken, name }, { repeatable: true });
    await setToken(res.token);
    await keepUser(res.user);
    sync().then(prepareOffline);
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

  const updateProfile = async (u: Partial<User> & { clear?: Clearable[] }) => {
    const updated = await api.put('/profile', u);
    await keepUser(updated);
    setUser(updated);
    return updated;
  };

  const logout = async () => {
    await unregisterFromPush();
    await signOutGoogle();
    await setToken(null);
    await forgetUser({ unsent: true });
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
