import {
  SUPPORTED_LOCALES,
  type Locale,
  type LocalizedStringArray,
  type LocalizedText,
} from '@/lib/i18n/locales';

export type { Locale, LocalizedStringArray, LocalizedText };
export { SUPPORTED_LOCALES };

export function isSupportedLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function resolveLocalized(
  field: LocalizedText | null | undefined,
  locale: Locale,
  fallback: Locale = 'az'
): string {
  if (!field) return '';

  const direct = field[locale]?.trim();
  if (direct) return direct;

  const fb = field[fallback]?.trim();
  if (fb) return fb;

  return field.az?.trim() ?? '';
}

export function resolveLocalizedArray(
  field: LocalizedStringArray | null | undefined,
  locale: Locale,
  fallback: Locale = 'az'
): string[] {
  if (!field) return [];

  const direct = field[locale];
  if (Array.isArray(direct) && direct.length > 0) return direct;

  const fb = field[fallback];
  if (Array.isArray(fb) && fb.length > 0) return fb;

  return Array.isArray(field.az) ? field.az : [];
}
