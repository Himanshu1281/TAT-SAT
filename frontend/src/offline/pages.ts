type Store = { get: (key: string) => Promise<any>; set: (key: string, value: any) => Promise<void>; removeAll: (prefix: string) => Promise<void> };

const PREFIX = 'offline:page:';
// Not saved: anything that says what is live right now
const SAVED = ['/meditations', '/music', '/guru/', '/stats/me', '/mood/', '/rank', '/qa', '/diary', '/books', '/community/'];
const PATIENCE_MS = 4000;

export const isSaved = (path: string) => SAVED.some((p) => path.startsWith(p));

/** The server stamps some replies with the time, which is no news. */
const content = (data: any) => JSON.stringify(data, (k, v) => (k === 'since' ? undefined : v));

/**
 * Loads pages from the server, with the copy from the last visit for when it is out of reach.
 * `onNews` is called when a slow reply turns out to differ from the copy already on screen.
 */
export function createPages({ store, load, builtIn, isOffline, whenOffline, onNews, patience = PATIENCE_MS }: {
  store: Store;
  load: (path: string) => Promise<any>;
  /** Content that ships with the app, used until there is a saved copy. */
  builtIn: (path: string) => any;
  isOffline: () => boolean;
  /** Calls back when the connection is lost; returns a function that stops watching. */
  whenOffline: (lost: () => void) => () => void;
  onNews: () => void;
  patience?: number;
}) {
  const justArrived = new Set<string>();
  let session = 0;

  const read = async (path: string) => (await store.get(PREFIX + path)) ?? builtIn(path) ?? null;

  const get = async (path: string): Promise<any> => {
    if (!isSaved(path)) return load(path);
    const started = session;
    const saved = await read(path);
    if (saved !== null && (justArrived.delete(path) || isOffline())) return saved;

    const reply = load(path).then(async (data) => {
      if (started === session) await store.set(PREFIX + path, data).catch(() => {});
      return data;
    });
    if (saved === null) return reply;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopWatching = () => {};
    const tooSlow = new Promise<'slow'>((resolve) => {
      timer = setTimeout(() => resolve('slow'), patience);
      stopWatching = whenOffline(() => resolve('slow'));
    });
    try {
      const first = await Promise.race([reply.then((data) => ({ data })), tooSlow]);
      if (first !== 'slow') return first.data;
      reply.then((data) => {
        if (started !== session || content(data) === content(saved)) return;
        justArrived.add(path);
        onNews();
      }).catch(() => {});
      return saved;
    } catch (e: any) {
      // The server answered and said no: the saved copy is not a truer answer
      if (e?.status >= 400 && e.status < 500) throw e;
      return saved;
    } finally { clearTimeout(timer); stopWatching(); }
  };

  const fetchMissing = async (paths: string[]) => {
    for (const path of paths) {
      if (isOffline()) return;
      if ((await store.get(PREFIX + path)) === null) await get(path).catch(() => {});
    }
  };

  /** Changes a saved copy, if there is one. */
  const update = async (path: string, change: (data: any) => any) => {
    const saved = await store.get(PREFIX + path);
    if (saved != null) await store.set(PREFIX + path, change(saved));
  };

  const clear = async () => {
    session += 1;
    justArrived.clear();
    await store.removeAll(PREFIX);
  };

  return { get, update, clear, fetchMissing };
}
