/**
 * What the app records about the user's practice. A record is kept on the phone first and
 * sent to the server when it can be reached, so nothing depends on having internet.
 */
export type RecordKind = 'mantra' | 'meditation' | 'mood' | 'diary' | 'diary-delete';

export type PhoneRecord = {
  /** Also sent to the server, which stores a record with the same id only once. */
  id: string;
  kind: RecordKind;
  body: any;
  /** When it happened, as an ISO time. */
  at: string;
  /** Set just before the first attempt to send it: from then on the server may have it. */
  tried?: boolean;
};

export function requestFor(r: PhoneRecord): { method: string; path: string; body?: any } {
  if (r.kind === 'diary-delete') return { method: 'DELETE', path: `/diary/${r.body.id}` };
  const path = { mantra: '/mantra/increment', meditation: '/meditation/complete', mood: '/mood', diary: '/diary' }[r.kind];
  return { method: 'POST', path, body: { ...r.body, client_id: r.id, at: r.at } };
}

/** Shows a page's data as it will be once the server has this record too. */
export function applyRecord(path: string, data: any, r: PhoneRecord, waiting: boolean): any {
  if (path === '/diary' && Array.isArray(data)) {
    if (r.kind === 'diary-delete') return data.filter((e) => e.id !== r.body.id);
    if (r.kind === 'diary' && !data.some((e) => e.id === r.id)) {
      const entry = { ...r.body, id: r.id, created_at: r.at, waiting };
      const at = data.findIndex((e) => new Date(e.created_at) <= new Date(r.at));
      return at < 0 ? [...data, entry] : [...data.slice(0, at), entry, ...data.slice(at)];
    }
  }
  if (path === '/stats/me' && data) {
    if (r.kind === 'mantra') return { ...data, mantra_count: data.mantra_count + r.body.count };
    if (r.kind === 'meditation') {
      return { ...data, total_sessions: data.total_sessions + 1, total_minutes: data.total_minutes + r.body.duration_minutes };
    }
  }
  return data;
}

export const applyRecords = (path: string, data: any, records: PhoneRecord[]) =>
  records.reduce((d, r) => applyRecord(path, d, r, true), data);

/** Adds a record to the waiting ones, joining or cancelling where the server need not see both. */
export function addRecord(waiting: PhoneRecord[], r: PhoneRecord): PhoneRecord[] {
  const last = waiting[waiting.length - 1];
  if (r.kind === 'mantra' && last?.kind === 'mantra' && !last.tried
    && last.body.mantra === r.body.mantra && last.at.slice(0, 10) === r.at.slice(0, 10)) {
    return [...waiting.slice(0, -1), { ...last, body: { ...last.body, count: last.body.count + r.body.count } }];
  }
  if (r.kind === 'diary-delete') {
    const written = waiting.find((w) => w.kind === 'diary' && w.id === r.body.id);
    const others = waiting.filter((w) => w !== written);
    // An entry that never left the phone needs no deleting anywhere else
    return written && !written.tried ? others : [...others, r];
  }
  return [...waiting, r];
}
