import { addRecord, PhoneRecord } from './records';

type Store = { get: (key: string) => Promise<any>; set: (key: string, value: any) => Promise<void>; remove: (key: string) => Promise<void> };
/** The server's answer to one record; `null` if it could not be reached. */
type Send = (r: PhoneRecord) => Promise<{ status: number } | null>;

const keyFor = (owner: string) => `offline:outbox:${owner}`;

/** Records waiting to be sent, kept apart for each account so one never sends another's. */
export function createOutbox({ store, send, onSent, onChange }: {
  store: Store; send: Send; onSent: (r: PhoneRecord) => Promise<void>; onChange: () => void;
}) {
  let owner: string | null = null;
  let waiting: PhoneRecord[] = [];
  let sending: Promise<void> | null = null;
  let ready: Promise<void> = Promise.resolve();
  let writing: Promise<void> = Promise.resolve();

  const change = (next: PhoneRecord[]) => {
    waiting = next;
    const key = owner && keyFor(owner);
    if (key) writing = writing.catch(() => {}).then(() => store.set(key, next));
    onChange();
    return writing;
  };

  const setOwner = (next: string | null) => {
    if (next === owner) return ready;
    owner = next;
    waiting = [];
    onChange();
    ready = (async () => {
      if (!next) return;
      await writing.catch(() => {});
      const stored = await store.get(keyFor(next));
      if (owner !== next) return;
      waiting = Array.isArray(stored) ? stored : [];
      onChange();
    })();
    return ready;
  };

  const add = async (r: PhoneRecord) => {
    await ready;
    if (!owner) throw new Error('Not signed in');
    const before = waiting;
    try {
      await change(addRecord(waiting, r));
    } catch (e) {
      if (waiting.includes(r)) change(before).catch(() => {}); // the phone could not keep it
      throw e;
    }
  };

  const sendAll = async () => {
    await ready;
    const from = owner;
    const skipped = new Set<string>();
    for (;;) {
      const next = waiting.find((r) => !skipped.has(r.id));
      if (!next || owner !== from) return;
      if (!next.tried) await change(waiting.map((r) => (r.id === next.id ? { ...r, tried: true } : r)));
      const reply = await send(next);
      if (owner !== from) return;
      // Out of reach, or signed out by the server: keep everything for later
      if (!reply || reply.status === 401 || [502, 503, 504].includes(reply.status)) return;
      const refused = reply.status >= 400 && reply.status < 500 && ![408, 429].includes(reply.status);
      if (reply.status < 400 || (refused && next.kind === 'diary-delete')) {
        await onSent(next);
        await change(waiting.filter((r) => r.id !== next.id));
      } else if (refused && next.kind !== 'diary') {
        await change(waiting.filter((r) => r.id !== next.id));
      } else {
        skipped.add(next.id); // never throw away what someone wrote
      }
    }
  };

  /** Sends what is waiting, oldest first. One run at a time. */
  const flush = () => {
    sending ??= sendAll().catch(() => {}).finally(() => { sending = null; });
    return sending;
  };

  /** Forgets the signed-in account's waiting records. */
  const clear = async () => {
    const key = owner && keyFor(owner);
    await setOwner(null);
    await writing.catch(() => {});
    if (key) await store.remove(key);
  };

  return { add, flush, clear, setOwner, waiting: () => waiting };
}
