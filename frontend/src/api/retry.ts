// The free backend sleeps when idle. Until it is back, the host's proxy answers with a
// bare 502/503/504 page, unlike our API, whose errors always carry a JSON "detail".
const GATEWAY_STATUSES = [502, 503, 504];
const RETRY_DELAYS_MS = [1500, 2500, 4000, 5000];
const GIVE_UP_AFTER_MS = 90_000;
const MAX_NETWORK_RETRIES = 2;
// The host waits 15 minutes before sleeping, so a reply this recent means it is awake.
const AWAKE_FOR_MS = 10 * 60_000;

export const SERVER_UNAVAILABLE = 'We could not reach the server. Please try again in a minute.';

export type Reply = { ok: boolean; status: number; data: any };

export function isServerAsleep(r: Reply) {
  return GATEWAY_STATUSES.includes(r.status) && !r.data?.detail;
}

type Clock = { now: () => number; sleep: (ms: number) => Promise<void> };

const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** Wraps `send` so that a sleeping server is waited for instead of failing the request. */
export function createSender(
  send: (path: string, opts: RequestInit) => Promise<Reply>,
  clock: Clock = realClock,
) {
  let lastReplyAt = -Infinity;
  let waking: Promise<void> | null = null;

  const sendOnce = async (path: string, opts: RequestInit) => {
    const reply = await send(path, opts);
    if (!isServerAsleep(reply)) lastReplyAt = clock.now();
    return reply;
  };

  const sendWithRetry = async (path: string, opts: RequestInit) => {
    const giveUpAt = clock.now() + GIVE_UP_AFTER_MS;
    let networkErrors = 0;
    for (let attempt = 0; ; attempt++) {
      const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
      const canWait = clock.now() + delay < giveUpAt;
      try {
        const reply = await sendOnce(path, opts);
        if (!isServerAsleep(reply) || !canWait) return reply;
      } catch (e) {
        // No reply at all usually means the phone is offline, so give up much sooner.
        if (++networkErrors > MAX_NETWORK_RETRIES || !canWait) throw e;
      }
      await clock.sleep(delay);
    }
  };

  /** Resolves once the server is awake, or once waiting any longer is pointless. Never throws. */
  const wake = (): Promise<void> => {
    if (clock.now() - lastReplyAt < AWAKE_FOR_MS) return Promise.resolve();
    waking ??= sendWithRetry('/', {})
      .then(() => {}, () => {})
      .finally(() => { waking = null; });
    return waking;
  };

  /**
   * `repeatable` requests are retried. Others (orders, diary entries...) could be saved
   * twice, so the server is woken first and they are sent exactly once.
   */
  const request = async (path: string, opts: RequestInit, repeatable: boolean) => {
    if (repeatable) return sendWithRetry(path, opts);
    await wake();
    return sendOnce(path, opts);
  };

  return { request, wake };
}
