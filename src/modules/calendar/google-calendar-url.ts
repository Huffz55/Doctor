import type { Locale } from '@/lib/db/types';
import type { ConsultationType, TimeWindow } from '@/modules/scheduling/validation';

/** Azerbaijan Standard Time (Asia/Baku) is permanently UTC+4 with no DST. */
export const BAKU_UTC_OFFSET_HOURS = 4;

export const BAKU_TIME_WINDOWS: Record<
  TimeWindow,
  { startBaku: string; endBaku: string; label: string }
> = {
  morning: { startBaku: '09:00', endBaku: '11:30', label: '09:00–11:30' },
  midday: { startBaku: '11:30', endBaku: '14:00', label: '11:30–14:00' },
  afternoon: { startBaku: '14:00', endBaku: '16:00', label: '14:00–16:00' },
  any: { startBaku: '09:00', endBaku: '16:00', label: '09:00–16:00' },
};

function parseBakuDateToUtcDate(isoDate: string, hhmm: string): Date {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!dateMatch || !timeMatch) {
    throw new Error(`Invalid Baku date/time: "${isoDate}" "${hhmm}"`);
  }
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  // Subtract UTC+4 offset to obtain exact UTC instant (safely handles day rollovers)
  const utcMs = Date.UTC(year, month - 1, day, hour - BAKU_UTC_OFFSET_HOURS, minute, 0, 0);
  return new Date(utcMs);
}

/** Converts an Asia/Baku local date (YYYY-MM-DD) and time (HH:MM) to Google Calendar compact UTC format YYYYMMDDTHHMMSSZ. */
export function bakuDateTimeToUtcCompact(isoDate: string, hhmm: string): string {
  const utc = parseBakuDateToUtcDate(isoDate, hhmm);
  return utc
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

/** Converts an Asia/Baku local date (YYYY-MM-DD) and time (HH:MM) to ISO-8601 UTC string YYYY-MM-DDTHH:MM:SSZ. */
export function bakuDateTimeToUtcIso(isoDate: string, hhmm: string): string {
  const utc = parseBakuDateToUtcDate(isoDate, hhmm);
  return utc.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function resolveBakuWindowRange(
  preferredDate: string,
  timeWindow: TimeWindow
): {
  startUtcCompact: string;
  endUtcCompact: string;
  startUtcIso: string;
  endUtcIso: string;
  bakuLabel: string;
} {
  const win = BAKU_TIME_WINDOWS[timeWindow] ?? BAKU_TIME_WINDOWS.any;
  return {
    startUtcCompact: bakuDateTimeToUtcCompact(preferredDate, win.startBaku),
    endUtcCompact: bakuDateTimeToUtcCompact(preferredDate, win.endBaku),
    startUtcIso: bakuDateTimeToUtcIso(preferredDate, win.startBaku),
    endUtcIso: bakuDateTimeToUtcIso(preferredDate, win.endBaku),
    bakuLabel: win.label,
  };
}

export interface GoogleCalendarTemplateInput {
  referenceCode: string;
  preferredDate: string;
  preferredTimeWindow: TimeWindow;
  consultationType: ConsultationType;
  locationName: string;
  city: string;
  addressLine?: string | null;
  specialtyTitle?: string | null;
  patientName?: string | null;
  locale?: Locale;
}

/**
 * Generates a 1-click "Add to Google Calendar" URL pre-filled with exact Asia/Baku -> UTC timestamps.
 */
export function buildGoogleCalendarTemplateUrl(input: GoogleCalendarTemplateInput): string {
  const range = resolveBakuWindowRange(input.preferredDate, input.preferredTimeWindow);
  const locale = input.locale ?? 'az';
  const isOnline = input.consultationType === 'online';

  let title: string;
  if (input.patientName) {
    // Clinician-facing event title
    title = `Qəbul: ${input.patientName} (${input.referenceCode})`;
  } else if (locale === 'ru') {
    title = input.specialtyTitle
      ? `Д-р Парвиз Дадашов — ${input.specialtyTitle}`
      : 'Д-р Парвиз Дадашов — Приём';
  } else if (locale === 'en') {
    title = input.specialtyTitle
      ? `Dr. Parviz Dadashov — ${input.specialtyTitle}`
      : 'Dr. Parviz Dadashov — Appointment';
  } else {
    title = input.specialtyTitle
      ? `Dr. Pərviz Dadaşov — ${input.specialtyTitle}`
      : 'Dr. Pərviz Dadaşov — Qəbul';
  }

  const location = isOnline
    ? locale === 'ru'
      ? 'Онлайн-консультация'
      : locale === 'en'
        ? 'Online consultation'
        : 'Onlayn konsultasiya'
    : [input.locationName, input.addressLine, input.city].filter(Boolean).join(', ');

  const detailsLines =
    locale === 'ru'
      ? [
          `Код обращения: ${input.referenceCode}`,
          `Время (Баку): ${range.bakuLabel}`,
          isOnline ? 'Формат: Онлайн-консультация' : `Клиника: ${location}`,
        ]
      : locale === 'en'
        ? [
            `Reference code: ${input.referenceCode}`,
            `Time (Baku): ${range.bakuLabel}`,
            isOnline ? 'Format: Online consultation' : `Location: ${location}`,
          ]
        : [
            `İstinad kodu: ${input.referenceCode}`,
            `Saat aralığı (Bakı): ${range.bakuLabel}`,
            isOnline ? 'Format: Onlayn konsultasiya' : `Məkan: ${location}`,
          ];

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${range.startUtcCompact}/${range.endUtcCompact}`,
    details: detailsLines.join('\n'),
    location,
    ctz: 'Asia/Baku',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
