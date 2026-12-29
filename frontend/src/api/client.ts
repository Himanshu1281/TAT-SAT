import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { builtIn } from '@/src/offline/builtIn';
import { isOffline, setStatus, tellNews, whenOffline } from '@/src/offline/connection';
import { createOutbox } from '@/src/offline/outbox';
import { createPages } from '@/src/offline/pages';
import { applyRecord, applyRecords, PhoneRecord, RecordKind, requestFor } from '@/src/offline/records';
import { storage } from '@/src/utils/storage';
import { createSender, isServerAsleep, SERVER_UNAVAILABLE } from './retry';

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const TOKEN_KEY = 'aathman_token';
const USER_KEY = 'offline:user';
// A sleeping server can take about a minute to answer; a dead connection never does.
const REPLY_WITHIN_MS = 75_000;

let TOKEN: string | null = null;

async function readToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;
      return raw;
    } catch { return null; }
  }
  return await storage.secureGet<string>(TOKEN_KEY, '');
}

async function writeToken(t: string | null) {
  if (Platform.OS === 'web') {
    try {
      if (t) window.localStorage.setItem(TOKEN_KEY, t);
      else window.localStorage.removeItem(TOKEN_KEY);
    } catch {}
    return;
  }
  if (t) await storage.secureSet(TOKEN_KEY, t);
  else await storage.secureRemove(TOKEN_KEY);
}

export async function loadToken() {
  if (TOKEN) return TOKEN;
  const t = await readToken();
  TOKEN = t && String(t).length > 0 ? String(t) : null;
  return TOKEN;
}

export async function setToken(t: string | null) {
  TOKEN = t;
  await writeToken(t);
}

const sender = createSender(async (path, opts) => {
  await loadToken();
  const headers: any = {
    'Content-Type': 'application/json',
    ...(opts.headers || {}),
  };
  if (TOKEN) headers['Authorization'] = `Bearer ${TOKEN}`;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), REPLY_WITHIN_MS);
  try {
    const res = await fetch(`${BASE}/api${path}`, { ...opts, headers, signal: abort.signal });
    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    setStatus({ offline: false });
    return { ok: res.ok, status: res.status, data };
  } catch (e) {
    setStatus({ offline: true });
    throw e;
  } finally { clearTimeout(timer); }
});

/** Starts waking the server if it may be asleep. Never throws. */
export const wakeServer = sender.wake;

async function request(path: string, opts: RequestInit = {}, repeatable = true) {
  const reply = await sender.request(path, opts, repeatable);
  if (!reply.ok) {
    const message = isServerAsleep(reply) ? SERVER_UNAVAILABLE : reply.data?.detail || `HTTP ${reply.status}`;
    const err: any = new Error(message);
    err.status = reply.status;
    err.data = reply.data;
    throw err;
  }
  return reply.data;
}

// ---- Offline ----
const store = {
  get: async (key: string) => {
    try { const raw = await AsyncStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
  },
  set: (key: string, value: any) => AsyncStorage.setItem(key, JSON.stringify(value)),
  remove: (key: string) => AsyncStorage.removeItem(key),
  removeAll: async (prefix: string) => {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(prefix));
    await AsyncStorage.multiRemove(keys);
  },
};

const pages = createPages({ store, load: (path) => request(path), builtIn, isOffline, whenOffline, onNews: tellNews });

const outbox = createOutbox({
  store,
  send: async (r) => {
    const { method, path, body } = requestFor(r);
    try {
      return await sender.request(path, { method, body: body && JSON.stringify(body) }, true);
    } catch { return null; }
  },
  // The saved pages must not lose sight of a record between sending it and the next load
  onSent: async (r) => {
    for (const path of ['/diary', '/stats/me']) await pages.update(path, (data) => applyRecord(path, data, r, false));
  },
  onChange: () => setStatus({ waiting: outbox.waiting().length }),
});

/** Keeps something the user did, now or offline, and sends it as soon as possible. */
export async function record(kind: RecordKind, body: any) {
  const r: PhoneRecord = { id: Crypto.randomUUID(), kind, body, at: new Date().toISOString() };
  await outbox.add(r);
  sync();
}

/** Sends what is waiting. While offline, first checks whether the server can be reached again. */
export async function sync() {
  if (isOffline()) {
    try { await sender.request('/', {}, true); } catch { return; }
  }
  const before = outbox.waiting().length;
  if (!before) return;
  await outbox.flush();
  if (outbox.waiting().length < before) tellNews();
}

const DAILY_PAGES = ['/meditations', '/music', '/diary', '/stats/me', '/guru/messages', '/guru/quote-today', '/qa', '/mood/weekly-stats', '/mood/monthly-stats'];

/** Loads the pages this phone has no copy of yet, so that they open offline even if never visited. */
export const prepareOffline = () => pages.fetchMissing(DAILY_PAGES);

/** Tries to send everything for a few seconds. Resolves to the number of records still waiting. */
export async function finishSync() {
  await Promise.race([sync(), new Promise((resolve) => setTimeout(resolve, 6000))]);
  return outbox.waiting().length;
}

export const savedUser = () => store.get(USER_KEY);

/** Remembers who is signed in, so that the app opens without internet too. */
export async function keepUser(user: any) {
  await outbox.setOwner(user.id);
  await store.set(USER_KEY, user).catch(() => {});
}

/**
 * Removes the account's pages from the phone. `unsent` also removes records not sent yet; without
 * it they stay on the phone and are sent when the same person signs in again.
 */
export async function forgetUser({ unsent }: { unsent: boolean }) {
  if (unsent) await outbox.clear(); else await outbox.setOwner(null);
  await store.remove(USER_KEY).catch(() => {});
  await pages.clear().catch(() => {});
}

export const api = {
  /** Falls back to the copy on the phone, and includes what has not been sent yet. */
  get: async (p: string) => {
    let data: any;
    try { data = await pages.get(p); } catch (e: any) {
      // An entry written offline shows even if the diary was never loaded on this phone
      if (p !== '/diary' || e?.status === 401 || !outbox.waiting().some((r) => r.kind === 'diary')) throw e;
      data = [];
    }
    return applyRecords(p, data, outbox.waiting());
  },
  // Pass repeatable only when sending the same request twice cannot create anything twice.
  post: (p: string, body?: any, { repeatable = false } = {}) =>
    request(p, { method: 'POST', body: JSON.stringify(body || {}) }, repeatable),
  put: (p: string, body?: any) => request(p, { method: 'PUT', body: JSON.stringify(body || {}) }),
  del: (p: string, body?: any) => request(p, { method: 'DELETE', body: body ? JSON.stringify(body) : undefined }),
};
