export const FOLLOW_UP_REASONS = [
  'Nəzarət müayinəsi',
  'Növbəti seans',
  'Analiz nəticələrinin baxışı',
] as const;

export type FollowUpReasonPreset = (typeof FOLLOW_UP_REASONS)[number];

export const FOLLOW_UP_STATUSES = ['pending', 'contacted', 'booked'] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const BLOCKED_DATE_SCOPES = ['all', 'baku', 'regional'] as const;
export type BlockedDateScope = (typeof BLOCKED_DATE_SCOPES)[number];

export interface BlockedDateItem {
  id: string;
  date: string;
  scope: BlockedDateScope;
  reason: string;
}

export function doesBlockedScopeApplyToConsultation(
  scope: BlockedDateScope,
  consultationType: 'in_clinic' | 'regional' | 'online'
): boolean {
  if (scope === 'all') return true;
  if (scope === 'baku') return consultationType === 'in_clinic';
  if (scope === 'regional') return consultationType === 'regional';
  return false;
}

export function findBlockingEntryForDate(
  blockedDates: readonly BlockedDateItem[] | undefined,
  dateIso: string,
  consultationType: 'in_clinic' | 'regional' | 'online'
): BlockedDateItem | null {
  if (!blockedDates || !dateIso) return null;
  const target = dateIso.slice(0, 10);
  return (
    blockedDates.find(
      (entry) =>
        entry.date === target && doesBlockedScopeApplyToConsultation(entry.scope, consultationType)
    ) ?? null
  );
}

export function getBlockedDateMessage(locale: 'az' | 'ru' | 'en' = 'az'): string {
  if (locale === 'ru') {
    return 'В выбранную дату приём не ведётся, пожалуйста, выберите другую дату';
  }
  if (locale === 'en') {
    return 'Appointments are not available on the selected date, please choose another date';
  }
  return 'Seçilən tarixdə qəbul aparılmır, zəhmət olmasa başqa tarix seçin';
}

export function expandIsoDateRange(
  startDate: string,
  endDate?: string | null,
  maxDays = 30
): string[] {
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!startMatch) {
    throw new Error('Başlanğıc tarixi düzgün deyil');
  }
  const effectiveEnd = endDate && endDate.trim().length > 0 ? endDate.trim() : startDate;
  const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(effectiveEnd);
  if (!endMatch) {
    throw new Error('Bitmə tarixi düzgün deyil');
  }

  const startMs = Date.UTC(Number(startMatch[1]), Number(startMatch[2]) - 1, Number(startMatch[3]));
  const endMs = Date.UTC(Number(endMatch[1]), Number(endMatch[2]) - 1, Number(endMatch[3]));
  if (endMs < startMs) {
    throw new Error('Bitmə tarixi başlanğıc tarixindən əvvəl ola bilməz');
  }

  const dayCount = Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
  if (dayCount > maxDays) {
    throw new Error(`Bir dəfəyə ən çox ${maxDays} gün əlavə etmək olar`);
  }

  const dates: string[] = [];
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(startMs + i * 24 * 60 * 60 * 1000);
    dates.push(
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
    );
  }
  return dates;
}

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

export const AZ_MONTH_NAMES = [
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
] as const;

export const AZ_WEEKDAY_SHORT = ['B.e', 'Ç.a', 'Ç.', 'C.a', 'C.', 'Ş.', 'B.'] as const;

export interface CalendarRegionalVisitRef {
  id: string;
  visitDate: string;
  city: string;
}

export interface CalendarDayCounts {
  baku: number;
  regional: number;
  online: number;
  total: number;
}

export interface CalendarMonthCell<
  TAppt extends { preferredDate: string; consultationType: string },
> {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  appointments: TAppt[];
  counts: CalendarDayCounts;
  regionalVisits: CalendarRegionalVisitRef[];
  blockedEntry: BlockedDateItem | null;
}

function formatUtcIso(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/**
 * Builds a Monday-first monthly calendar grid (5 or 6 complete weeks)
 * mapping appointments, regional trip dates, and blocked dates to each day cell.
 */
export function buildCalendarMonthGrid<
  TAppt extends { preferredDate: string; consultationType: string },
>(opts: {
  year: number;
  month: number;
  todayIso: string;
  appointments: readonly TAppt[];
  regionalVisits?: readonly CalendarRegionalVisitRef[];
  blockedDates?: readonly BlockedDateItem[];
}): CalendarMonthCell<TAppt>[] {
  const { year, month, todayIso, appointments, regionalVisits = [], blockedDates = [] } = opts;

  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lastOfMonth = new Date(Date.UTC(year, month, 0));
  const daysInMonth = lastOfMonth.getUTCDate();

  // JS getUTCDay(): 0=Sun..6=Sat -> Monday-first offset: 0=Mon..6=Sun
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const apptsByDate = new Map<string, TAppt[]>();
  for (const appt of appointments) {
    const key = appt.preferredDate.slice(0, 10);
    const list = apptsByDate.get(key) ?? [];
    list.push(appt);
    apptsByDate.set(key, list);
  }

  const regionalByDate = new Map<string, CalendarRegionalVisitRef[]>();
  for (const visit of regionalVisits) {
    const key = visit.visitDate.slice(0, 10);
    const list = regionalByDate.get(key) ?? [];
    list.push(visit);
    regionalByDate.set(key, list);
  }

  const blockedByDate = new Map<string, BlockedDateItem>();
  for (const entry of blockedDates) {
    blockedByDate.set(entry.date.slice(0, 10), entry);
  }

  const gridStartMs = Date.UTC(year, month - 1, 1 - startOffset);
  const cells: CalendarMonthCell<TAppt>[] = [];

  for (let i = 0; i < totalCells; i++) {
    const current = new Date(gridStartMs + i * 24 * 60 * 60 * 1000);
    const isoDate = formatUtcIso(current);
    const dayAppts = apptsByDate.get(isoDate) ?? [];

    let baku = 0;
    let regional = 0;
    let online = 0;
    for (const appt of dayAppts) {
      if (appt.consultationType === 'regional') regional += 1;
      else if (appt.consultationType === 'online') online += 1;
      else baku += 1;
    }

    cells.push({
      isoDate,
      dayNumber: current.getUTCDate(),
      inCurrentMonth: current.getUTCFullYear() === year && current.getUTCMonth() === month - 1,
      isToday: isoDate === todayIso,
      appointments: dayAppts,
      counts: {
        baku,
        regional,
        online,
        total: dayAppts.length,
      },
      regionalVisits: regionalByDate.get(isoDate) ?? [],
      blockedEntry: blockedByDate.get(isoDate) ?? null,
    });
  }

  return cells;
}
