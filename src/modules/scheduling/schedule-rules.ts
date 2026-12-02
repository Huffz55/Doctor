import type { ConsultationType } from './validation';

const MAX_BOOKING_HORIZON_DAYS = 180;

export function formatUtcIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Returns ISO weekday 1 (Monday) through 7 (Sunday) for a YYYY-MM-DD string.
 */
export function getIsoWeekday(isoDate: string): number {
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== isoDate) {
    return -1;
  }
  const jsDay = parsed.getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

export interface ScheduleValidationInput {
  consultationType: ConsultationType;
  locationKind: 'primary_clinic' | 'regional_clinic' | 'online';
  recurringWeekdays: number[];
  preferredDate: string;
  matchedRegionalVisitDateId: string | null;
  now?: Date;
}

export interface ScheduleValidationResult {
  ok: boolean;
  reason?: string;
}

export function validateLocationScheduleMatch(
  input: ScheduleValidationInput
): ScheduleValidationResult {
  const isoWeekday = getIsoWeekday(input.preferredDate);
  if (isoWeekday === -1) {
    return { ok: false, reason: 'Invalid calendar date' };
  }

  const now = input.now ?? new Date();
  const todayIso = formatUtcIsoDate(now);
  if (input.preferredDate < todayIso) {
    return { ok: false, reason: 'Preferred date cannot be in the past' };
  }

  const maxDate = new Date(now.getTime() + MAX_BOOKING_HORIZON_DAYS * 24 * 60 * 60 * 1000);
  if (input.preferredDate > formatUtcIsoDate(maxDate)) {
    return { ok: false, reason: 'Preferred date exceeds scheduling horizon' };
  }

  const expectedKind =
    input.consultationType === 'in_clinic'
      ? 'primary_clinic'
      : input.consultationType === 'regional'
        ? 'regional_clinic'
        : 'online';

  if (input.locationKind !== expectedKind) {
    return { ok: false, reason: 'Selected location does not match consultation type' };
  }

  // Explicitly posted open regional visit date always satisfies regional scheduling
  if (input.locationKind === 'regional_clinic' && input.matchedRegionalVisitDateId) {
    return { ok: true };
  }

  // Recurring weekday rule (Baku Mon-Fri, Regional weekend fallback, Online Mon-Fri)
  if (input.recurringWeekdays.length > 0 && !input.recurringWeekdays.includes(isoWeekday)) {
    return { ok: false, reason: 'Selected clinic does not accept appointments on that weekday' };
  }

  return { ok: true };
}
