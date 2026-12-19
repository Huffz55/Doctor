/**
 * Masks sensitive patient identifiers for screen-sharing / consultation privacy mode
 * ("Məxfilik rejimi"). Underlying data remains intact for API calls and clinician actions.
 */
export function maskPatientName(name: string | null | undefined, enabled: boolean): string {
  const raw = (name ?? '').trim();
  if (!raw) return 'Adsız qeyd';
  if (!enabled) return raw;

  return raw
    .split(/\s+/)
    .map((part) => {
      const chars = Array.from(part);
      if (chars.length <= 1) return `${chars[0] ?? '*'}***`;
      const maskedLen = Math.min(Math.max(chars.length - 1, 3), 7);
      return `${chars[0]}${'*'.repeat(maskedLen)}`;
    })
    .join(' ');
}

export function maskPhoneNumber(phone: string | null | undefined, enabled: boolean): string {
  const raw = (phone ?? '').trim();
  if (!raw) return '';
  if (!enabled) return raw;

  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10 && digits.startsWith('994')) {
    const tail = digits.slice(-2);
    return `+994 ** *** ** ${tail}`;
  }
  if (digits.length >= 4) {
    const tail = digits.slice(-2);
    const prefix = raw.startsWith('+') ? '+' : '';
    return `${prefix}*** ** ** ${tail}`;
  }
  return '*** ** **';
}
