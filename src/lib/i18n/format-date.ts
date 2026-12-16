import type { Locale } from '@/lib/db/types';

const MONTHS_BY_LOCALE: Record<Locale, readonly string[]> = {
  az: [
    'Yanvar',
    'Fevral',
    'Mart',
    'Aprel',
    'May',
    'İyun',
    'İyul',
    'Avqust',
    'Sentyabr',
    'Oktyabr',
    'Noyabr',
    'Dekabr',
  ],
  ru: [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

const SHORT_MONTHS_BY_LOCALE: Record<Locale, readonly string[]> = {
  az: ['YAN', 'FEV', 'MAR', 'APR', 'MAY', 'İYN', 'İYL', 'AVQ', 'SEN', 'OKT', 'NOY', 'DEK'],
  ru: ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
};

const WEEKDAYS_BY_LOCALE: Record<Locale, { saturday: string; sunday: string }> = {
  az: { saturday: 'Şənbə', sunday: 'Bazar' },
  ru: { saturday: 'Суббота', sunday: 'Воскресенье' },
  en: { saturday: 'Saturday', sunday: 'Sunday' },
};

/**
 * Extracts tabular day number and localized 3-letter uppercase month code
 * (e.g. { day: "19", monthShort: "DEK" }) for editorial calendar badges.
 */
export function getCalendarBadgeParts(
  isoDate: string,
  locale: Locale = 'az'
): { day: string; monthShort: string } | null {
  const datePart = isoDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return null;
  }

  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthShort = SHORT_MONTHS_BY_LOCALE[locale][monthIndex];

  if (!monthShort || !Number.isFinite(day)) {
    return null;
  }

  return { day: String(day), monthShort };
}

/**
 * Formats an ISO YYYY-MM-DD (or ISO timestamp) date string into a localized
 * human-readable clinical date (e.g. "12 Dekabr" or "12 Dekabr 2026")
 * without timezone drift or raw ISO output.
 */
export function formatHumanDate(
  isoDate: string,
  locale: Locale = 'az',
  options?: { includeYear?: boolean }
): string {
  const datePart = isoDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return isoDate;
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTHS_BY_LOCALE[locale][monthIndex];

  if (!monthName || !Number.isFinite(day) || !Number.isFinite(year)) {
    return isoDate;
  }

  return options?.includeYear ? `${day} ${monthName} ${year}` : `${day} ${monthName}`;
}

export function getRegionalWeekdayLabel(day: 'saturday' | 'sunday', locale: Locale = 'az'): string {
  return WEEKDAYS_BY_LOCALE[locale][day];
}
