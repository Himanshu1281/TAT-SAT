import Constants from 'expo-constants';

/** Version of the installed app, such as "1.0.13". */
export const APP_VERSION = Constants.expoConfig?.version || '';

/** Whether version `a` is newer than `b`. Compares number by number, so 1.0.10 is newer than 1.0.9. */
export function isNewer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map((n) => parseInt(n, 10) || 0));
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}
