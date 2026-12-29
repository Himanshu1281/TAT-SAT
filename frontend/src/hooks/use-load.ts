import { useCallback, useEffect, useRef, useState } from 'react';
import { useNews } from '@/src/offline/connection';

/** Loads data for a screen and keeps track of loading, failure and pull-to-refresh. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const loader = useRef(load);
  loader.current = load;
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const run = ++latest.current;
    setFailed(false);
    try {
      const result = await loader.current();
      if (run === latest.current) setData(result);
    } catch {
      if (run === latest.current) setFailed(true);
    }
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  useNews(reload);

  // Old data stays on screen if a later refresh fails.
  return { data, failed: failed && data === null, loading: data === null && !failed, refreshing, reload, refresh };
}
