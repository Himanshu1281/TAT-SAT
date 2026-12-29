import { useEffect, useRef, useSyncExternalStore } from 'react';

/** What the screens show about the connection. `waiting` counts records not yet sent. */
type Status = { offline: boolean; waiting: number };

let status: Status = { offline: false, waiting: 0 };
const watchers = new Set<() => void>();
const newsWatchers = new Set<() => void>();

export const isOffline = () => status.offline;

export function setStatus(change: Partial<Status>) {
  const next = { ...status, ...change };
  if (next.offline === status.offline && next.waiting === status.waiting) return;
  const back = status.offline && !next.offline;
  status = next;
  watchers.forEach((w) => w());
  if (back) tellNews();
}

/** Tells the screens that newer content can be loaded. */
export const tellNews = () => newsWatchers.forEach((w) => w());

const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };

export const whenOffline = (lost: () => void) => watch(() => { if (status.offline) lost(); });

export const useConnection = () => useSyncExternalStore(watch, () => status, () => status);

/** Runs `reload` when the phone is back online, or when newer content has arrived. */
export function useNews(reload: () => void) {
  const latest = useRef(reload);
  useEffect(() => { latest.current = reload; });
  useEffect(() => {
    const w = () => latest.current();
    newsWatchers.add(w);
    return () => { newsWatchers.delete(w); };
  }, []);
}
