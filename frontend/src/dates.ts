/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Reads YYYY-MM-DD as a local day (noon, so no time zone can move it to another day). */
export const fromDayKey = (key: string) => new Date(`${key}T12:00:00`);

/** "Today", "Yesterday" or "Fri, 25 Dec". */
export function friendlyDay(key: string): string {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === dayKey()) return 'Today';
  if (key === dayKey(yesterday)) return 'Yesterday';
  return fromDayKey(key).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}
