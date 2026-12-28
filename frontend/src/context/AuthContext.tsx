import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api, loadToken, setToken } from '../api/client';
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
    });
  } catch { /* silent — push is best-effort */ }
}

type User = {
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
  streak?: number;
};

type Ctx = {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<{ is_new: boolean } | null>;
  updateProfile: (u: Partial<User>) => Promise<User>;
  logout: () => Promise<void>;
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

  useEffect(() => {
    (async () => {
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const signInWithGoogle = async () => {
    const idToken = await getFirebaseIdToken();
    if (!idToken) return null;
    const res = await api.post('/auth/firebase', { id_token: idToken });
    await setToken(res.token);
    if (res.user?.id) registerForPush(res.user.id);
    setUser(res.user);
    return { is_new: !!res.is_new };
  };

  const updateProfile = async (u: Partial<User>) => {
    const updated = await api.put('/profile', u);
    setUser(updated);
    return updated;
  };

  const logout = async () => {
    await signOutGoogle();
    await setToken(null);
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ user, loading, signInWithGoogle, updateProfile, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}
