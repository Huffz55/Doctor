'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Ban,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  MapPin,
  Video,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatHumanDate } from '@/lib/i18n/format-date';
import {
  AZ_MONTH_NAMES,
  AZ_WEEKDAY_SHORT,
  buildCalendarMonthGrid,
  getBakuIsoDate,
  type BlockedDateItem,
  type CalendarRegionalVisitRef,
} from '@/lib/scheduling/clinic-dates';
import { buildGoogleCalendarTemplateUrl } from '@/modules/calendar/google-calendar-url';
import type { InspectedAppointment } from '../../../scripts/lib/clinic-ops';

interface AppointmentsCalendarViewProps {
  appointments: InspectedAppointment[];
  regionalVisits: CalendarRegionalVisitRef[];
  blockedDates: BlockedDateItem[];
  onSelectAppointment: (appointment: InspectedAppointment) => void;
}

const STATUS_META: Record<
  string,
  { label: string; variant: 'warning' | 'success' | 'primary' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Gözləmədə', variant: 'warning' },
  confirmed: { label: 'Təsdiqlənmiş', variant: 'primary' },
  completed: { label: 'Tamamlanmış', variant: 'success' },
  cancelled: { label: 'Ləğv edilib', variant: 'danger' },
  rescheduled: { label: 'Dəyişdirilib', variant: 'neutral' },
  no_show: { label: 'Gəlməyib', variant: 'neutral' },
};

const TIME_WINDOW_LABELS: Record<string, string> = {
  morning: 'Səhər · 09:00–11:30',
  midday: 'Günorta · 11:30–14:00',
  afternoon: 'Günortadan sonra · 14:00–16:00',
  any: 'İstənilən uyğun saat',
};

const BLOCKED_SCOPE_LABELS: Record<BlockedDateItem['scope'], string> = {
  all: 'Bütün qəbullar bağlıdır',
  baku: 'Bakı qəbulu bağlıdır',
  regional: 'Regional qəbul bağlıdır',
};

function parseYearMonth(isoDate: string): { year: number; month: number } {
  const parts = isoDate.split('-');
  return {
    year: Number(parts[0]) || 2026,
    month: Number(parts[1]) || 1,
  };
}

export function AppointmentsCalendarView({
  appointments,
  regionalVisits,
  blockedDates,
  onSelectAppointment,
}: AppointmentsCalendarViewProps) {
  const todayIso = useMemo(() => getBakuIsoDate(), []);
  const initialYm = useMemo(() => parseYearMonth(todayIso), [todayIso]);

  const [viewYear, setViewYear] = useState(initialYm.year);
  const [viewMonth, setViewMonth] = useState(initialYm.month);
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [icsFeedUrl, setIcsFeedUrl] = useState<string | null>(null);
  const [copiedFeed, setCopiedFeed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/clinician/calendar-feed/url')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: { feedPath?: string } } | null) => {
        if (!active || !json?.ok || !json.data?.feedPath) return;
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        setIcsFeedUrl(`${origin}${json.data.feedPath}`);
      })
      .catch(() => {
        // Non-blocking optional calendar feed banner
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyFeedUrl = async () => {
    if (!icsFeedUrl) return;
    try {
      await navigator.clipboard.writeText(icsFeedUrl);
      setCopiedFeed(true);
      setTimeout(() => setCopiedFeed(false), 2500);
    } catch {
      // Clipboard optional
    }
  };

  const cells = useMemo(
    () =>
      buildCalendarMonthGrid({
        year: viewYear,
        month: viewMonth,
        todayIso,
        appointments,
        regionalVisits,
        blockedDates,
      }),
    [viewYear, viewMonth, todayIso, appointments, regionalVisits, blockedDates]
  );

  const selectedCell = useMemo(
    () => cells.find((c) => c.isoDate === selectedIso) ?? null,
    [cells, selectedIso]
  );

  const selectedDayAppointments = useMemo(() => {
    if (selectedCell) return selectedCell.appointments;
    return appointments.filter((a) => a.preferredDate.slice(0, 10) === selectedIso);
  }, [selectedCell, appointments, selectedIso]);

  const selectedDayRegionalVisits = useMemo(() => {
    if (selectedCell) return selectedCell.regionalVisits;
    return regionalVisits.filter((v) => v.visitDate.slice(0, 10) === selectedIso);
  }, [selectedCell, regionalVisits, selectedIso]);

  const selectedDayBlocked = useMemo(() => {
    if (selectedCell) return selectedCell.blockedEntry;
    return blockedDates.find((b) => b.date.slice(0, 10) === selectedIso) ?? null;
  }, [selectedCell, blockedDates, selectedIso]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const ym = parseYearMonth(todayIso);
    setViewYear(ym.year);
    setViewMonth(ym.month);
    setSelectedIso(todayIso);
  };

  const handleDayClick = (isoDate: string, inCurrentMonth: boolean) => {
    setSelectedIso(isoDate);
    if (!inCurrentMonth) {
      const ym = parseYearMonth(isoDate);
      setViewYear(ym.year);
      setViewMonth(ym.month);
    }
  };

  const monthLabel = `${AZ_MONTH_NAMES[viewMonth - 1]} ${viewYear}`;

  return (
    <div className="space-y-4">
      {icsFeedUrl && (
        <div
          data-testid="clinician-ics-feed-bar"
          className="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold text-ink">
              Google Təqvim canlı sinxronizasiya (.ics)
            </p>
            <p className="truncate font-mono text-[11px] text-ink-muted">{icsFeedUrl}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-testid="clinician-ics-copy-btn"
            onClick={() => void handleCopyFeedUrl()}
            className="shrink-0"
          >
            {copiedFeed ? (
              <>
                <Check className="h-3.5 w-3.5 text-success-fg" aria-hidden="true" />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Abunə linkini kopyala</span>
              </>
            )}
          </Button>
        </div>
      )}

      <div
        data-testid="appointments-calendar-view"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* Monthly Grid */}
        <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-4 sm:p-5 lg:col-span-8">
          {/* Month Header & Controls */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2
                data-testid="calendar-month-heading"
                className="font-serif text-xl font-medium text-ink"
              >
                {monthLabel}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleGoToday}
                data-testid="calendar-today-btn"
              >
                Bu gün
              </Button>
              <div className="inline-flex items-center rounded-[var(--radius-md)] border border-hairline bg-canvas">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Əvvəlki ay"
                  data-testid="calendar-prev-month"
                  className="inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-l-[var(--radius-md)] text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Növbəti ay"
                  data-testid="calendar-next-month"
                  className="inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-r-[var(--radius-md)] border-l border-hairline text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              Bakı
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-warning-fg" aria-hidden="true" />
              Regionlar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success-fg" aria-hidden="true" />
              Onlayn
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-[var(--radius-sm)] border border-danger-fg/50 bg-danger-bg"
                aria-hidden="true"
              />
              Qəbul aparılmayan gün
            </span>
          </div>

          {/* Weekday Header */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {AZ_WEEKDAY_SHORT.map((day) => (
              <div
                key={day}
                className="py-2 text-xs font-semibold tracking-wide text-ink-muted uppercase"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label={monthLabel}>
            {cells.map((cell) => {
              const isSelected = cell.isoDate === selectedIso;
              const isBlocked = cell.blockedEntry !== null;
              const hasRegionalTrip = cell.regionalVisits.length > 0;

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  data-testid={`calendar-day-${cell.isoDate}`}
                  aria-pressed={isSelected}
                  onClick={() => handleDayClick(cell.isoDate, cell.inCurrentMonth)}
                  className={[
                    'relative flex min-h-[76px] cursor-pointer flex-col justify-between rounded-[var(--radius-md)] border p-1.5 text-left transition-colors sm:min-h-[88px] sm:p-2',
                    isSelected
                      ? 'border-primary bg-primary-subtle/70 ring-1 ring-primary'
                      : isBlocked
                        ? 'border-danger-fg/25 bg-danger-bg/40 hover:border-danger-fg/50'
                        : cell.inCurrentMonth
                          ? 'border-hairline bg-canvas hover:border-border-strong hover:bg-surface-subtle/50'
                          : 'border-hairline/60 bg-surface-subtle/40 text-ink-muted hover:border-hairline',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={[
                        'inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums',
                        cell.isToday
                          ? 'bg-primary font-semibold text-on-primary'
                          : cell.inCurrentMonth
                            ? 'font-medium text-ink'
                            : 'text-ink-muted',
                      ].join(' ')}
                    >
                      {cell.dayNumber}
                    </span>

                    {isBlocked && (
                      <Ban
                        className="h-3.5 w-3.5 shrink-0 text-danger-fg"
                        aria-label="Qəbul aparılmayan gün"
                      />
                    )}
                  </div>

                  {/* Regional Trip City Marker */}
                  {hasRegionalTrip && (
                    <p className="truncate text-[10px] font-medium text-warning-fg">
                      {cell.regionalVisits.map((v) => v.city).join(', ')}
                    </p>
                  )}

                  {/* Appointment Count Indicators */}
                  {cell.counts.total > 0 ? (
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {cell.counts.baku > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-[var(--radius-sm)] bg-primary-subtle px-1 py-0.5 font-mono text-[10px] font-semibold text-primary tabular-nums">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-primary"
                            aria-hidden="true"
                          />
                          {cell.counts.baku}
                        </span>
                      )}
                      {cell.counts.regional > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-[var(--radius-sm)] bg-warning-bg px-1 py-0.5 font-mono text-[10px] font-semibold text-warning-fg tabular-nums">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-warning-fg"
                            aria-hidden="true"
                          />
                          {cell.counts.regional}
                        </span>
                      )}
                      {cell.counts.online > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-[var(--radius-sm)] bg-success-bg px-1 py-0.5 font-mono text-[10px] font-semibold text-success-fg tabular-nums">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-success-fg"
                            aria-hidden="true"
                          />
                          {cell.counts.online}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="h-4" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda */}
        <aside
          data-testid="calendar-day-agenda"
          className="flex flex-col rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5 lg:col-span-4"
        >
          <div className="border-b border-hairline pb-3.5">
            <p className="text-xs font-medium text-ink-muted">Seçilmiş günün gündəliyi</p>
            <h3 className="mt-1 font-serif text-lg font-medium text-ink">
              {formatHumanDate(selectedIso, 'az', { includeYear: true })}
            </h3>
            <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
              {selectedDayAppointments.length === 0
                ? 'Bu tarix üçün qəbul sorğusu yoxdur'
                : `${selectedDayAppointments.length} qəbul müraciəti`}
            </p>
          </div>

          {/* Blocked Day Notice */}
          {selectedDayBlocked && (
            <div className="mt-4 rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-xs text-danger-fg">
              <p className="font-semibold">Qəbul aparılmayan gün</p>
              <p className="mt-0.5">
                {BLOCKED_SCOPE_LABELS[selectedDayBlocked.scope]}
                {selectedDayBlocked.reason ? ` · ${selectedDayBlocked.reason}` : ''}
              </p>
            </div>
          )}

          {/* Scheduled Regional Visit Banner */}
          {selectedDayRegionalVisits.length > 0 && (
            <div className="mt-4 rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg px-3.5 py-3 text-xs text-warning-fg">
              <p className="font-semibold">Planlaşdırılmış regional qəbul</p>
              <p className="mt-0.5">{selectedDayRegionalVisits.map((v) => v.city).join(' · ')}</p>
            </div>
          )}

          {/* Day Appointments List */}
          <div className="mt-4 flex-1 space-y-3">
            {selectedDayAppointments.length === 0 ? (
              <div className="rounded-[var(--radius-md)] border border-dashed border-hairline bg-surface-subtle/50 px-4 py-8 text-center text-xs text-ink-muted">
                Bu günə uyğun qeydiyyatlı müraciət yoxdur. Təqvimdən başqa gün seçin.
              </div>
            ) : (
              selectedDayAppointments.map((appt) => {
                const statusMeta = STATUS_META[appt.status] ?? {
                  label: appt.status,
                  variant: 'neutral' as const,
                };
                return (
                  <div
                    key={appt.id}
                    data-testid={`agenda-item-${appt.referenceCode}`}
                    className="rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/40 p-3.5 transition-colors hover:border-border-strong"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {appt.patientName}
                        </p>
                        <p className="font-mono text-xs text-ink-muted">{appt.referenceCode}</p>
                      </div>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    </div>

                    <div className="mt-2.5 space-y-1 text-xs text-ink-secondary">
                      <p className="flex items-center gap-1.5">
                        {appt.consultationType === 'online' ? (
                          <Video
                            className="h-3.5 w-3.5 shrink-0 text-success-fg"
                            aria-hidden="true"
                          />
                        ) : (
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          {appt.consultationType === 'online'
                            ? 'Onlayn konsultasiya'
                            : `${appt.city} · ${appt.locationName}`}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span>
                          {TIME_WINDOW_LABELS[appt.preferredTimeWindow] ?? appt.preferredTimeWindow}
                        </span>
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                      {appt.status === 'confirmed' && (
                        <a
                          href={buildGoogleCalendarTemplateUrl({
                            referenceCode: appt.referenceCode,
                            preferredDate: appt.preferredDate,
                            preferredTimeWindow: appt.preferredTimeWindow as
                              'morning' | 'midday' | 'afternoon' | 'any',
                            consultationType: appt.consultationType as
                              'in_clinic' | 'regional' | 'online',
                            locationName: appt.locationName,
                            city: appt.city,
                            specialtyTitle: appt.specialtyTitle,
                            patientName: appt.patientName,
                            locale: 'az',
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:text-primary"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Google Təqvim</span>
                        </a>
                      )}
                      <button
                        type="button"
                        data-testid={`agenda-open-${appt.referenceCode}`}
                        onClick={() => onSelectAppointment(appt)}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[var(--radius-md)] border border-primary/30 bg-canvas px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-subtle"
                      >
                        <span>Müraciəti aç</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
