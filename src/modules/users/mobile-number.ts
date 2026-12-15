/**
 * Indian mobile numbers, as users type them: "98765 43210", "+91 98765-43210", "09876543210". Returns the number as
 * "+91" and its 10 digits, or null when it is not a real mobile number (wrong length, not starting 6 to 9, or an
 * obvious filler such as 9999999999 or 9876543210).
 */
export function normalizeIndianMobile(raw: string): string | null {
  let digits = raw.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) {
    if (!digits.startsWith('+91')) return null;
    digits = digits.slice(3);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  if (/^(\d)\1{9}$/.test(digits) || FILLERS.has(digits)) return null;
  return `+91${digits}`;
}

/** Numbers people type to get past a form. */
const FILLERS = new Set([
  '9876543210',
  '9012345678',
  '6789012345',
  '7894561230',
  '9988776655',
]);
