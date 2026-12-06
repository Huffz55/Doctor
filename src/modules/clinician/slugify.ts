const AZ_CHAR_MAP: Record<string, string> = {
  ə: 'e',
  Ə: 'e',
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

export function slugifyAz(input: string): string {
  const mapped = Array.from(input.trim())
    .map((ch) => AZ_CHAR_MAP[ch] ?? ch)
    .join('')
    .toLowerCase();

  return mapped
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}
