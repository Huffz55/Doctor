'use client';

import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Ban,
  CalendarPlus,
  Camera,
  Clock,
  FileText,
  MapPin,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { formatHumanDate } from '@/lib/i18n/format-date';
import {
  AZ_MONTH_NAMES,
  AZ_WEEKDAY_SHORT,
  buildCalendarMonthGrid,
  type BlockedDateItem,
  type CalendarRegionalVisitRef,
} from '@/lib/scheduling/clinic-dates';
import { cn } from '@/lib/utils';
import { buildGoogleCalendarTemplateUrl } from '@/modules/calendar/google-calendar-url';
import type { InspectedAppointment } from '../../../scripts/lib/clinic-ops';

interface AppointmentsCalendarViewProps {
  appointments: InspectedAppointment[];
  regionalVisits: CalendarRegionalVisitRef[];
  blockedDates: BlockedDateItem[];
  isDoctor: boolean;
  todayIso: string;
  viewYear: number;
  viewMonth: number;
  activeAppointmentId?: string | null;
  onNavigateMonth: (year: number, month: number) => void;
  onSelectAppointment: (appointment: InspectedAppointment) => void;
}

const STATUS_TONE: Record<string, { label: string; toneClass: string; dotClass: string }> = {
  pending: {
    label: 'Gözləmədə',
    toneClass: 'studio-tone-pending',
    dotClass: 'studio-dot-pending',
  },
  confirmed: {
    label: 'Təsdiqlənmiş',
    toneClass: 'studio-tone-confirmed',
    dotClass: 'studio-dot-confirmed',
  },
  completed: {
    label: 'Tamamlanmış',
    toneClass: 'studio-tone-completed',
    dotClass: 'studio-dot-completed',
  },
  cancelled: {
    label: 'Ləğv edilib',
    toneClass: 'studio-tone-cancelled',
    dotClass: 'studio-dot-cancelled',
  },
  rescheduled: {
    label: 'Dəyişdirilib',
    toneClass: 'studio-tone-neutral',
    dotClass: 'studio-dot-neutral',
  },
  no_show: {
    label: 'Gəlməyib',
    toneClass: 'studio-tone-neutral',
    dotClass: 'studio-dot-neutral',
  },
};

const TIME_CHIP_LABEL: Record<string, string> = {
  morning: '09:00',
  midday: '11:30',
  afternoon: '14:00',
  any: 'Gün içi',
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
  isDoctor,
  todayIso,
  viewYear,
  viewMonth,
  activeAppointmentId,
  onNavigateMonth,
  onSelectAppointment,
}: AppointmentsCalendarViewProps) {
  const [selectedIso, setSelectedIso] = useState<string | null>(null);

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

  const weekCount = Math.max(5, Math.ceil(cells.length / 7));

  const selectedCell = useMemo(
    () => (selectedIso ? (cells.find((c) => c.isoDate === selectedIso) ?? null) : null),
    [cells, selectedIso]
  );

  const selectedDayAppointments = useMemo(() => {
    if (!selectedIso) return [];
    if (selectedCell) return selectedCell.appointments;
    return appointments.filter((a) => a.preferredDate.slice(0, 10) === selectedIso);
  }, [selectedCell, appointments, selectedIso]);

  const selectedDayRegionalVisits = useMemo(() => {
    if (!selectedIso) return [];
    if (selectedCell) return selectedCell.regionalVisits;
    return regionalVisits.filter((v) => v.visitDate.slice(0, 10) === selectedIso);
  }, [selectedCell, regionalVisits, selectedIso]);

  const selectedDayBlocked = useMemo(() => {
    if (!selectedIso) return null;
    if (selectedCell) return selectedCell.blockedEntry;
    return blockedDates.find((b) => b.date.slice(0, 10) === selectedIso) ?? null;
  }, [selectedCell, blockedDates, selectedIso]);

  const handleDaySelect = (isoDate: string, inCurrentMonth: boolean, hasAgendaContent: boolean) => {
    if (!inCurrentMonth) {
      const ym = parseYearMonth(isoDate);
      onNavigateMonth(ym.year, ym.month);
    }
    if (hasAgendaContent) {
      setSelectedIso((cur) => (cur === isoDate ? null : isoDate));
    } else {
      setSelectedIso(null);
    }
  };

  const monthLabel = `${AZ_MONTH_NAMES[viewMonth - 1]} ${viewYear}`;
  const showDayAgenda =
    selectedIso !== null &&
    (selectedDayAppointments.length > 0 ||
      selectedDayRegionalVisits.length > 0 ||
      selectedDayBlocked !== null);

  return (
    <div data-testid="appointments-calendar-view" className="studio-view-enter space-y-4">
      {/* Edge-to-Edge Spacious Monthly Calendar Surface */}
      <section className="studio-surface p-2.5 sm:p-3.5">
        {/* Weekday Headers */}
        <div className="mb-1 grid grid-cols-7 gap-1 sm:gap-1.5">
          {AZ_WEEKDAY_SHORT.map((day) => (
            <div
              key={day}
              className="py-1 text-center text-[11px] font-semibold tracking-wider text-ink-muted uppercase sm:px-2 sm:text-left"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Full-Height Monthly Grid */}
        <div
          data-weeks={String(weekCount)}
          className="studio-cal-grid grid grid-cols-7 gap-1 sm:gap-1.5"
          role="grid"
          aria-label={monthLabel}
        >
          {cells.map((cell) => {
            const isSelected = cell.isoDate === selectedIso;
            const isBlocked = cell.blockedEntry !== null;
            const hasRegionalTrip = cell.regionalVisits.length > 0;
            const hasAgendaContent = cell.appointments.length > 0 || hasRegionalTrip || isBlocked;
            const visibleAppts = cell.appointments.slice(0, 3);
            const overflowCount = cell.appointments.length - visibleAppts.length;

            return (
              <div
                key={cell.isoDate}
                role="gridcell"
                data-testid={`calendar-day-${cell.isoDate}`}
                data-outside={!cell.inCurrentMonth ? 'true' : 'false'}
                data-today={cell.isToday ? 'true' : 'false'}
                data-selected={isSelected ? 'true' : 'false'}
                data-blocked={isBlocked ? 'true' : 'false'}
                onClick={() => handleDaySelect(cell.isoDate, cell.inCurrentMonth, hasAgendaContent)}
                className="studio-cal-cell flex cursor-pointer flex-col p-1.5 sm:p-2"
              >
                {/* Day Number + Blocked / Regional Indicator */}
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDaySelect(cell.isoDate, cell.inCurrentMonth, hasAgendaContent);
                    }}
                    className={cn(
                      'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-sm tabular-nums transition-colors',
                      cell.isToday
                        ? 'bg-primary font-semibold text-on-primary'
                        : cell.inCurrentMonth
                          ? 'font-medium text-ink hover:bg-surface-subtle'
                          : 'font-normal text-ink-muted'
                    )}
                  >
                    {cell.dayNumber}
                  </button>

                  <div className="flex items-center gap-1">
                    {hasRegionalTrip && (
                      <span
                        title={cell.regionalVisits.map((v) => v.city).join(', ')}
                        className="studio-tone-pending hidden max-w-[84px] truncate rounded-md border px-1.5 py-0.5 text-[10px] font-medium md:inline-block"
                      >
                        {cell.regionalVisits.map((v) => v.city).join(', ')}
                      </span>
                    )}
                    {isBlocked && (
                      <Ban
                        className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                        aria-label="Qəbul aparılmayan gün"
                      />
                    )}
                  </div>
                </div>

                {/* Desktop & Tablet: Generous Calm Muted-Tone Appointment Chips */}
                {cell.appointments.length > 0 && (
                  <>
                    <div className="mt-1.5 hidden flex-1 flex-col gap-1 sm:flex">
                      {visibleAppts.map((appt) => {
                        const tone = STATUS_TONE[appt.status] ?? {
                          label: appt.status,
                          toneClass: 'studio-tone-neutral',
                          dotClass: 'studio-dot-neutral',
                        };
                        const hasPhotos =
                          isDoctor &&
                          (appt.intake?.attachments ?? []).some(
                            (a) => a.mimeType !== 'application/pdf'
                          );
                        const hasAi = isDoctor && Boolean(appt.intake?.aiAssessment);
                        const hasUrgent =
                          isDoctor && (appt.intake?.aiAssessment?.redFlagCount ?? 0) > 0;
                        const isActiveAppt = activeAppointmentId === appt.id;

                        return (
                          <button
                            key={appt.id}
                            type="button"
                            data-testid={`calendar-chip-${appt.referenceCode}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectAppointment(appt);
                            }}
                            className={cn(
                              'studio-cal-chip group flex w-full cursor-pointer items-center justify-between gap-1.5 px-2 py-1 text-left text-xs leading-tight',
                              tone.toneClass,
                              isActiveAppt && 'ring-1 ring-primary'
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 shrink-0 rounded-full',
                                  hasUrgent ? 'studio-dot-urgent' : tone.dotClass
                                )}
                                aria-hidden="true"
                              />
                              <span className="shrink-0 font-mono text-[10.5px] opacity-80 tabular-nums">
                                {TIME_CHIP_LABEL[appt.preferredTimeWindow] ?? ''}
                              </span>
                              <span className="truncate font-medium">{appt.patientName}</span>
                            </span>

                            {(hasPhotos || hasAi) && (
                              <span className="flex shrink-0 items-center gap-0.5 opacity-70">
                                {hasPhotos && <Camera className="h-3 w-3" aria-hidden="true" />}
                                {hasAi && !hasPhotos && (
                                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                                )}
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {overflowCount > 0 && (
                        <button
                          type="button"
                          data-testid={`calendar-overflow-${cell.isoDate}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIso(cell.isoDate);
                          }}
                          className="self-start rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary-subtle tabular-nums cursor-pointer"
                        >
                          +{overflowCount} daha
                        </button>
                      )}
                    </div>

                    {/* Mobile (< 640px): Compact Dots so 320px stays zero-overflow */}
                    <div className="mt-auto flex flex-wrap items-center gap-1 pt-1 sm:hidden">
                      {cell.appointments.slice(0, 4).map((appt) => {
                        const tone = STATUS_TONE[appt.status] ?? {
                          dotClass: 'studio-dot-neutral',
                        };
                        return (
                          <span
                            key={appt.id}
                            className={cn('h-1.5 w-1.5 rounded-full', tone.dotClass)}
                            aria-hidden="true"
                          />
                        );
                      })}
                      {cell.appointments.length > 4 && (
                        <span className="font-mono text-[9px] text-ink-muted">
                          +{cell.appointments.length - 4}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Quiet Inline Status Legend Tucked Cleanly on Bottom Edge */}
        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 border-t border-hairline/70 pt-2 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="studio-dot-pending h-2 w-2 rounded-full" aria-hidden="true" />
            Gözləmədə
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="studio-dot-confirmed h-2 w-2 rounded-full" aria-hidden="true" />
            Təsdiqlənmiş
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="studio-dot-completed h-2 w-2 rounded-full" aria-hidden="true" />
            Tamamlanmış
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="studio-dot-cancelled h-2 w-2 rounded-full" aria-hidden="true" />
            Ləğv
          </span>
        </div>
      </section>

      {/* Selected Day Agenda Strip — Only Rendered When a Day With Items Is Clicked */}
      {showDayAgenda && selectedIso && (
        <section
          data-testid="calendar-day-agenda"
          className="studio-view-enter studio-surface p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h3 className="font-serif text-lg font-medium text-ink">
                {formatHumanDate(selectedIso, 'az', { includeYear: true })}
              </h3>
              {selectedDayAppointments.length > 0 && (
                <span className="text-xs text-ink-muted tabular-nums">
                  {selectedDayAppointments.length} qəbul müraciəti
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedDayRegionalVisits.length > 0 && (
                <span className="studio-tone-pending rounded-full border px-2.5 py-0.5 text-xs font-medium">
                  Regional qəbul · {selectedDayRegionalVisits.map((v) => v.city).join(', ')}
                </span>
              )}
              {selectedDayBlocked && (
                <span className="studio-tone-cancelled rounded-full border px-2.5 py-0.5 text-xs font-medium">
                  {BLOCKED_SCOPE_LABELS[selectedDayBlocked.scope]}
                  {selectedDayBlocked.reason ? ` · ${selectedDayBlocked.reason}` : ''}
                </span>
              )}
              <button
                type="button"
                onClick={() => setSelectedIso(null)}
                aria-label="Gün siyahısını bağla"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {selectedDayAppointments.length > 0 && (
            <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {selectedDayAppointments.map((appt) => {
                const tone = STATUS_TONE[appt.status] ?? {
                  label: appt.status,
                  toneClass: 'studio-tone-neutral',
                  dotClass: 'studio-dot-neutral',
                };
                const allAttachments = isDoctor ? (appt.intake?.attachments ?? []) : [];
                const photoCount = allAttachments.filter(
                  (a) => a.mimeType !== 'application/pdf'
                ).length;
                const hasAi = isDoctor && Boolean(appt.intake?.aiAssessment);
                const redFlags = isDoctor ? (appt.intake?.aiAssessment?.redFlagCount ?? 0) : 0;

                return (
                  <div
                    key={appt.id}
                    data-testid={`agenda-item-${appt.referenceCode}`}
                    onClick={() => onSelectAppointment(appt)}
                    className="studio-card studio-cal-chip flex cursor-pointer flex-col justify-between gap-3 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {appt.patientName}
                        </p>
                        <p className="font-mono text-[11px] text-ink-muted">{appt.referenceCode}</p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                          tone.toneClass
                        )}
                      >
                        <span
                          className={cn('h-1.5 w-1.5 rounded-full', tone.dotClass)}
                          aria-hidden="true"
                        />
                        {tone.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                          <span>
                            {TIME_WINDOW_LABELS[appt.preferredTimeWindow] ??
                              appt.preferredTimeWindow}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {appt.consultationType === 'online' ? (
                            <Video className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                          )}
                          <span>{appt.consultationType === 'online' ? 'Onlayn' : appt.city}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-ink-muted">
                        {photoCount > 0 && <Camera className="h-3.5 w-3.5" aria-hidden="true" />}
                        {hasAi && <FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                        {redFlags > 0 && (
                          <span
                            className="studio-dot-urgent h-2 w-2 rounded-full"
                            title="Təcili diqqət"
                            aria-label="Təcili diqqət"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-hairline/70 pt-2.5">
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
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          <CalendarPlus className="h-3 w-3" aria-hidden="true" />
                          <span>Google</span>
                        </a>
                      )}
                      <button
                        type="button"
                        data-testid={`agenda-open-${appt.referenceCode}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAppointment(appt);
                        }}
                        className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-primary-border bg-primary-subtle/60 px-2.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary-subtle"
                      >
                        <span>Dosyeni aç</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
