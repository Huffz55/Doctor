'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import { findBlockingEntryForDate, type BlockedDateItem } from '@/lib/scheduling/clinic-dates';
import { cn } from '@/lib/utils';
import type { ConsultationType } from '@/modules/scheduling';

interface ClinicDatePickerProps {
  id: string;
  name?: string;
  locale: Locale;
  value: string;
  onChange: (nextIsoDate: string) => void;
  placeholder: string;
  hasError?: boolean;
  ariaDescribedBy?: string;
  blockedDates?: readonly BlockedDateItem[];
  consultationType?: ConsultationType;
  required?: boolean;
}

const CALENDAR_I18N: Record<
  Locale,
  {
    months: readonly string[];
    weekdays: readonly string[];
    today: string;
    tomorrow: string;
    prevMonth: string;
    nextMonth: string;
    dialogLabel: string;
  }
> = {
  az: {
    months: [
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
    weekdays: ['Be', 'Ça', 'Ç', 'Ca', 'C', 'Ş', 'B'],
    today: 'Bu gün',
    tomorrow: 'Sabah',
    prevMonth: 'Əvvəlki ay',
    nextMonth: 'Növbəti ay',
    dialogLabel: 'Tarix seçimi təqvimi',
  },
  ru: {
    months: [
      'Январь',
      'Февраль',
      'Март',
      'Апрель',
      'Май',
      'Июнь',
      'Июль',
      'Август',
      'Сентябрь',
      'Октябрь',
      'Ноябрь',
      'Декабрь',
    ],
    weekdays: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    today: 'Сегодня',
    tomorrow: 'Завтра',
    prevMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
    dialogLabel: 'Календарь выбора даты',
  },
  en: {
    months: [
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
    weekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    today: 'Today',
    tomorrow: 'Tomorrow',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    dialogLabel: 'Date selection calendar',
  },
};

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function getLocalTodayParts(): { year: number; month: number; day: number; iso: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  return { year, month, day, iso: toIsoDate(year, month, day) };
}

function getLocalTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseIsoYearMonth(iso: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (month < 0 || month > 11) return null;
  return { year, month };
}

export function ClinicDatePicker({
  id,
  name = 'preferredDate',
  locale,
  value,
  onChange,
  placeholder,
  hasError = false,
  ariaDescribedBy,
  blockedDates,
  consultationType = 'in_clinic',
  required = true,
}: ClinicDatePickerProps) {
  const copy = CALENDAR_I18N[locale] ?? CALENDAR_I18N.az;
  const today = useMemo(() => getLocalTodayParts(), []);
  const tomorrowIso = useMemo(() => getLocalTomorrowIso(), []);

  const initialYm = parseIsoYearMonth(value) ?? { year: today.year, month: today.month };
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialYm.year);
  const [viewMonth, setViewMonth] = useState(initialYm.month);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const parsed = parseIsoYearMonth(value);
        if (parsed) {
          setViewYear(parsed.year);
          setViewMonth(parsed.month);
        } else {
          setViewYear(today.year);
          setViewMonth(today.month);
        }
      }
      return next;
    });
  };

  const canGoPrev = viewYear > today.year || (viewYear === today.year && viewMonth > today.month);

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    // Monday-first offset: Mon=0 ... Sun=6
    const jsDay = firstOfMonth.getDay();
    const leadingBlanks = jsDay === 0 ? 6 : jsDay - 1;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{
      key: string;
      day: number | null;
      iso: string | null;
      isPast: boolean;
      isToday: boolean;
      isSelected: boolean;
      isBlocked: boolean;
    }> = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({
        key: `blank-${i}`,
        day: null,
        iso: null,
        isPast: false,
        isToday: false,
        isSelected: false,
        isBlocked: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toIsoDate(viewYear, viewMonth, day);
      const isPast = iso < today.iso;
      const isBlocked = Boolean(
        !isPast && findBlockingEntryForDate(blockedDates, iso, consultationType)
      );
      cells.push({
        key: iso,
        day,
        iso,
        isPast,
        isToday: iso === today.iso,
        isSelected: iso === value,
        isBlocked,
      });
    }

    return cells;
  }, [viewYear, viewMonth, today.iso, value, blockedDates, consultationType]);

  const formattedDisplay = value
    ? formatHumanDate(value, locale, { includeYear: false })
    : placeholder;

  return (
    <div ref={containerRef} className="relative">
      {/* Synced hidden-visually input for native form serialization & automated date-fill compatibility */}
      <input
        id={id}
        name={name}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        aria-invalid={hasError}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      <button
        ref={triggerRef}
        type="button"
        data-testid="booking-date-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${id}-popover`}
        aria-describedby={ariaDescribedBy}
        onClick={handleToggleOpen}
        className={cn(
          'flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] border bg-canvas px-3.5 text-sm font-medium text-ink transition-colors hover:border-primary focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25',
          hasError ? 'border-danger-fg' : open ? 'border-primary' : 'border-border-strong'
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">{formattedDisplay}</span>
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200',
            open && 'rotate-180 text-primary'
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={`${id}-popover`}
          role="dialog"
          aria-label={copy.dialogLabel}
          data-lenis-prevent
          data-testid="clinic-date-picker-popover"
          className="clinical-popover-enter absolute left-0 top-full z-40 mt-2 w-[308px] max-w-[calc(100vw-2rem)] rounded-xl border border-hairline bg-canvas p-4 shadow-[0_22px_54px_-22px_rgba(9,34,53,0.24)] sm:left-auto sm:right-0"
        >
          {/* Month Header & Arrows */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="calendar-prev-month"
              aria-label={copy.prevMonth}
              disabled={!canGoPrev}
              onClick={handlePrevMonth}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-hairline bg-surface-elevated text-ink-secondary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <span
              data-testid="calendar-month-label"
              className="font-serif text-[15px] font-medium text-ink"
            >
              {copy.months[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              data-testid="calendar-next-month"
              aria-label={copy.nextMonth}
              onClick={handleNextMonth}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-hairline bg-surface-elevated text-ink-secondary transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Localized Weekday Headers */}
          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
            {copy.weekdays.map((dayLabel, idx) => (
              <span
                key={`${dayLabel}-${idx}`}
                className="py-1 text-[11px] font-medium text-ink-muted"
              >
                {dayLabel}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              if (!cell.iso || cell.day === null) {
                return <span key={cell.key} className="h-9 w-full" aria-hidden="true" />;
              }

              return (
                <button
                  key={cell.key}
                  type="button"
                  data-testid={`calendar-day-${cell.iso}`}
                  disabled={cell.isPast}
                  aria-pressed={cell.isSelected}
                  aria-current={cell.isToday ? 'date' : undefined}
                  onClick={() => handleSelectDate(cell.iso!)}
                  className={cn(
                    'relative flex h-9 w-full cursor-pointer flex-col items-center justify-center rounded-[var(--radius-md)] text-xs tabular-nums transition-colors',
                    cell.isPast && 'cursor-not-allowed text-ink-muted/35',
                    !cell.isPast &&
                      !cell.isSelected &&
                      'text-ink hover:bg-primary-subtle hover:text-primary',
                    cell.isToday &&
                      !cell.isSelected &&
                      'font-semibold ring-1 ring-inset ring-accent-warm',
                    cell.isSelected &&
                      'bg-cinema font-semibold text-on-anchor hover:bg-primary-active',
                    cell.isBlocked && !cell.isSelected && 'text-ink-muted line-through'
                  )}
                >
                  <span>{cell.day}</span>
                  {cell.isBlocked && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute bottom-1 h-1 w-1 rounded-full',
                        cell.isSelected ? 'bg-accent-warm' : 'bg-warning-fg/70'
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Quick Convenience Actions: Today / Tomorrow */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-hairline pt-3">
            <button
              type="button"
              data-testid="calendar-quick-today"
              onClick={() => handleSelectDate(today.iso)}
              className="flex-1 cursor-pointer rounded-[var(--radius-md)] border border-hairline bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
            >
              {copy.today}
            </button>
            <button
              type="button"
              data-testid="calendar-quick-tomorrow"
              onClick={() => handleSelectDate(tomorrowIso)}
              className="flex-1 cursor-pointer rounded-[var(--radius-md)] border border-primary/35 bg-primary-subtle px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-border/50"
            >
              {copy.tomorrow}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
