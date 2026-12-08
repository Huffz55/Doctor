export const FOLLOW_UP_REASONS = [
  'Nəzarət müayinəsi',
  'Növbəti seans',
  'Analiz nəticələrinin baxışı',
] as const;

export type FollowUpReasonPreset = (typeof FOLLOW_UP_REASONS)[number];

export const FOLLOW_UP_STATUSES = ['pending', 'contacted', 'booked'] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

const BAKU_TIMEZONE = 'Asia/Baku';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getBakuDateParts(now: Date): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BAKU_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(now);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? '1970');
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? '01');
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? '01');
  return { year, month, day };
}

/**
 * Returns YYYY-MM-DD in Asia/Baku local time, optionally offset by whole calendar days.
 */
export function getBakuIsoDate(now: Date = new Date(), offsetDays = 0): string {
  const { year, month, day } = getBakuDateParts(now);
  const shifted = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

/**
 * Returns tomorrow's YYYY-MM-DD date in Asia/Baku time.
 */
export function getBakuTomorrowIsoDate(now: Date = new Date()): string {
  return getBakuIsoDate(now, 1);
}

/**
 * Checks whether an ISO date string (YYYY-MM-DD) matches tomorrow in Asia/Baku time.
 */
export function isTomorrowInBaku(
  isoDate: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!isoDate) return false;
  return isoDate.slice(0, 10) === getBakuTomorrowIsoDate(now);
}

/**
 * Computes a follow-up target date (YYYY-MM-DD) 1, 3, or 6 months ahead from today in Asia/Baku,
 * clamping end-of-month dates cleanly (e.g., Jan 31 + 1 month -> Feb 28/29).
 */
export function computeFollowUpPresetDate(months: 1 | 3 | 6, now: Date = new Date()): string {
  const { year, month, day } = getBakuDateParts(now);
  const totalZeroMonths = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(totalZeroMonths / 12);
  const targetMonthIndex = totalZeroMonths % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return `${targetYear}-${pad2(targetMonthIndex + 1)}-${pad2(clampedDay)}`;
}
