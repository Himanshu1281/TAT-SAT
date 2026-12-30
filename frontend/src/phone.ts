/**
 * The number as it is stored, such as "+919876543210", or null if it cannot be a phone number.
 * Without a country code it has to be an Indian mobile number.
 */
export function phoneNumber(text: string): string | null {
  let n = text.replace(/[\s().-]/g, '').replace(/^00/, '+');
  if (/^(0|91)?[6-9]\d{9}$/.test(n)) n = `+91${n.slice(-10)}`;
  if (n.startsWith('+91')) return /^\+91[6-9]\d{9}$/.test(n) ? n : null;
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null;
}

/** "+919876543210" as "+91 98765 43210". Other countries' numbers stay as they are. */
export const showPhone = (n: string) => n.replace(/^(\+91)(\d{5})(\d{5})$/, '$1 $2 $3');
