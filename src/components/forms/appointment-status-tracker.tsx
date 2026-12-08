'use client';

import { useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
  Video,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input, Textarea } from '@/components/ui/input';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { AppointmentStatusDTO } from '@/modules/scheduling/status';

interface AppointmentStatusTrackerProps {
  locale: Locale;
  initialReferenceCode?: string;
}

const STATUS_BADGE_VARIANT: Record<
  string,
  'warning' | 'primary' | 'success' | 'danger' | 'neutral'
> = {
  pending: 'warning',
  confirmed: 'primary',
  completed: 'success',
  cancelled: 'danger',
  rescheduled: 'neutral',
  no_show: 'neutral',
};

export function AppointmentStatusTracker({
  locale,
  initialReferenceCode = '',
}: AppointmentStatusTrackerProps) {
  const t = useTranslations('statusTracker');
  const tBooking = useTranslations('booking');
  const tErrors = useTranslations('errors');

  const [referenceCode, setReferenceCode] = useState(initialReferenceCode.toUpperCase());
  const [phoneLast4, setPhoneLast4] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<AppointmentStatusDTO | null>(null);

  const [downloadingCal, setDownloadingCal] = useState(false);
  const [confirmingAttendance, setConfirmingAttendance] = useState(false);

  const [showChangeForm, setShowChangeForm] = useState(false);
  const [changeType, setChangeType] = useState<'reschedule' | 'cancel'>('reschedule');
  const [requestedDate, setRequestedDate] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [submittingChange, setSubmittingChange] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setChangeSuccess(null);
    setChangeError(null);

    const trimmedRef = referenceCode.trim().toUpperCase();
    const digits4 = phoneLast4.replace(/\D/g, '');
    if (trimmedRef.length < 4 || digits4.length !== 4) {
      setError(t('notFound'));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/appointments/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceCode: trimmedRef,
          phoneLast4: digits4,
          locale,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        code?: string;
        data?: AppointmentStatusDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setRecord(null);
        setError(res.status === 429 ? tErrors('rateLimited') : t('notFound'));
        return;
      }
      setRecord(json.data);
      setShowChangeForm(false);
    } catch {
      setError(tErrors('generic'));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCalendar = async () => {
    if (!record) return;
    setDownloadingCal(true);
    setError(null);
    try {
      const res = await fetch('/api/appointments/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceCode: record.referenceCode,
          phoneLast4: phoneLast4.replace(/\D/g, ''),
          locale,
        }),
      });
      if (!res.ok) {
        setError(tErrors('generic'));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `appointment-${record.referenceCode}.ics`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(tErrors('generic'));
    } finally {
      setDownloadingCal(false);
    }
  };

  const handleConfirmAttendance = async () => {
    if (!record) return;
    setConfirmingAttendance(true);
    setError(null);
    try {
      const res = await fetch('/api/appointments/confirm-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceCode: record.referenceCode,
          phoneLast4: phoneLast4.replace(/\D/g, ''),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { patientConfirmedAt: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(res.status === 429 ? tErrors('rateLimited') : tErrors('generic'));
        return;
      }
      setRecord({
        ...record,
        patientConfirmedAt: json.data.patientConfirmedAt,
      });
    } catch {
      setError(tErrors('generic'));
    } finally {
      setConfirmingAttendance(false);
    }
  };

  const handleSubmitChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;
    setChangeError(null);
    setChangeSuccess(null);

    if (changeType === 'reschedule' && !requestedDate) {
      setChangeError(tErrors('dateRequired'));
      return;
    }

    setSubmittingChange(true);
    try {
      const res = await fetch('/api/appointments/request-change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceCode: record.referenceCode,
          phoneLast4: phoneLast4.replace(/\D/g, ''),
          requestType: changeType,
          requestedDate: changeType === 'reschedule' ? requestedDate : null,
          note: changeNote.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          patientRequestType: 'reschedule' | 'cancel';
          patientRequestedDate: string | null;
        };
      };
      if (!res.ok || !json.ok || !json.data) {
        setChangeError(res.status === 429 ? tErrors('rateLimited') : tErrors('generic'));
        return;
      }

      setRecord({
        ...record,
        patientRequestType: json.data.patientRequestType,
        patientRequestedDate: json.data.patientRequestedDate,
      });
      setChangeSuccess(
        changeType === 'reschedule' ? t('changeSuccessReschedule') : t('changeSuccessCancel')
      );
      setShowChangeForm(false);
      setChangeNote('');
    } catch {
      setChangeError(tErrors('generic'));
    } finally {
      setSubmittingChange(false);
    }
  };

  const statusKey = (
    ['pending', 'confirmed', 'completed', 'cancelled', 'rescheduled', 'no_show'].includes(
      record?.status ?? ''
    )
      ? record!.status
      : 'pending'
  ) as 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rescheduled' | 'no_show';

  return (
    <div className="space-y-5">
      {/* Lookup Form */}
      <form
        onSubmit={handleLookup}
        noValidate
        className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="space-y-1 sm:col-span-5">
            <Label htmlFor="status-ref-code">{t('referenceCodeLabel')}</Label>
            <Input
              id="status-ref-code"
              name="referenceCode"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value.toUpperCase())}
              placeholder={t('referenceCodePlaceholder')}
              className="font-mono uppercase tabular-nums"
              required
            />
          </div>

          <div className="space-y-1 sm:col-span-4">
            <Label htmlFor="status-phone-last4">{t('phoneLast4Label')}</Label>
            <Input
              id="status-phone-last4"
              name="phoneLast4"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={phoneLast4}
              onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={t('phoneLast4Placeholder')}
              className="font-mono tabular-nums"
              required
            />
          </div>

          <div className="sm:col-span-3">
            <Button type="submit" disabled={loading} className="min-h-[44px] w-full">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? t('checking') : t('submit')}</span>
            </Button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3.5 py-2.5 text-sm text-danger-fg"
          >
            {error}
          </div>
        )}
      </form>

      {/* Status Result Card */}
      {record && (
        <div
          data-testid="status-result-card"
          className="space-y-5 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5 md:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-[var(--radius-sm)] border border-hairline bg-surface-subtle px-2.5 py-1 font-mono text-sm font-semibold text-primary tabular-nums">
                {record.referenceCode}
              </span>
              <Badge variant={STATUS_BADGE_VARIANT[record.status] ?? 'neutral'}>
                {t(`statuses.${statusKey}`)}
              </Badge>
              {record.patientRequestType === 'reschedule' && (
                <Badge variant="warning">
                  {t('pendingRequestReschedule')}
                  {record.patientRequestedDate
                    ? ` · ${formatHumanDate(record.patientRequestedDate, locale, { includeYear: true })}`
                    : ''}
                </Badge>
              )}
              {record.patientRequestType === 'cancel' && (
                <Badge variant="danger">{t('pendingRequestCancel')}</Badge>
              )}
              {record.patientConfirmedAt && (
                <Badge variant="success" data-testid="attendance-confirmed-badge">
                  <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                  {t('attendanceConfirmed')}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(record.status === 'pending' || record.status === 'confirmed') &&
                !record.patientConfirmedAt && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleConfirmAttendance}
                    disabled={confirmingAttendance}
                    data-testid="confirm-attendance-button"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {confirmingAttendance ? t('confirmingAttendance') : t('confirmAttendance')}
                    </span>
                  </Button>
                )}

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleDownloadCalendar}
                disabled={downloadingCal}
                data-testid="add-to-calendar-button"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>{downloadingCal ? t('downloadingCalendar') : t('addToCalendar')}</span>
              </Button>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {t('dateLabel')}
              </dt>
              <dd className="text-sm font-medium text-ink tabular-nums">
                {formatHumanDate(record.preferredDate, locale, { includeYear: true })}
              </dd>
              <dd className="text-xs text-ink-secondary tabular-nums">
                {tBooking(`windows.${record.preferredTimeWindow}`)}
              </dd>
            </div>

            <div className="space-y-1">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                {record.consultationType === 'online' ? (
                  <Video className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                )}
                {t('locationLabel')}
              </dt>
              {record.consultationType === 'online' ? (
                <dd className="text-sm text-ink-secondary">{t('onlineNote')}</dd>
              ) : (
                <>
                  <dd className="text-sm font-medium text-ink">
                    {record.locationName} · {record.city}
                  </dd>
                  <dd className="text-xs text-ink-secondary">{record.addressLine}</dd>
                  {record.mapDirectionsUrl && (
                    <dd className="pt-0.5">
                      <a
                        href={record.mapDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
                      >
                        <span>{t('mapLink')}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </dd>
                  )}
                </>
              )}
            </div>

            <div className="space-y-1">
              <dt className="text-xs font-medium text-ink-muted">{t('specialtyLabel')}</dt>
              <dd className="text-sm font-medium text-ink">
                {record.specialtyTitle ?? t('specialtyGeneral')}
              </dd>
            </div>
          </dl>

          {/* Preparation Reminder */}
          <div className="rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-4">
            <p className="text-xs font-semibold text-ink">{t('prepTitle')}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
              {record.preparationNotes ?? t('prepDefault')}
            </p>
          </div>

          {changeSuccess && (
            <div
              role="status"
              data-testid="change-request-success"
              className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-3.5 text-sm text-ink"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-success-fg"
                aria-hidden="true"
              />
              <span>{changeSuccess}</span>
            </div>
          )}

          {/* Reschedule or Cancel Inline Section */}
          {record.status !== 'completed' && record.status !== 'cancelled' && (
            <div className="border-t border-hairline pt-4">
              {!showChangeForm ? (
                <button
                  type="button"
                  data-testid="toggle-change-form-button"
                  onClick={() => {
                    setShowChangeForm(true);
                    setChangeError(null);
                  }}
                  className="inline-flex min-h-[40px] cursor-pointer items-center text-sm font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
                >
                  {t('changeToggle')}
                </button>
              ) : (
                <form onSubmit={handleSubmitChange} noValidate className="space-y-3.5">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={changeType === 'reschedule'}
                      onClick={() => setChangeType('reschedule')}
                      className={
                        changeType === 'reschedule'
                          ? 'min-h-[40px] cursor-pointer rounded-[var(--radius-md)] border border-primary bg-primary-subtle px-3.5 text-xs font-semibold text-primary'
                          : 'min-h-[40px] cursor-pointer rounded-[var(--radius-md)] border border-border-strong bg-canvas px-3.5 text-xs font-medium text-ink-secondary hover:border-primary'
                      }
                    >
                      {t('changeReschedule')}
                    </button>
                    <button
                      type="button"
                      aria-pressed={changeType === 'cancel'}
                      onClick={() => setChangeType('cancel')}
                      className={
                        changeType === 'cancel'
                          ? 'min-h-[40px] cursor-pointer rounded-[var(--radius-md)] border border-danger-fg bg-danger-bg px-3.5 text-xs font-semibold text-danger-fg'
                          : 'min-h-[40px] cursor-pointer rounded-[var(--radius-md)] border border-border-strong bg-canvas px-3.5 text-xs font-medium text-ink-secondary hover:border-danger-fg'
                      }
                    >
                      {t('changeCancel')}
                    </button>
                  </div>

                  {changeType === 'reschedule' && (
                    <div className="max-w-xs space-y-1">
                      <Label htmlFor="change-requested-date">{t('requestedDateLabel')}</Label>
                      <Input
                        id="change-requested-date"
                        type="date"
                        min={todayIso}
                        value={requestedDate}
                        onChange={(e) => setRequestedDate(e.target.value)}
                        className="font-mono tabular-nums"
                        required
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label htmlFor="change-note">{t('changeNoteLabel')}</Label>
                    <Textarea
                      id="change-note"
                      rows={2}
                      maxLength={400}
                      value={changeNote}
                      onChange={(e) => setChangeNote(e.target.value)}
                      placeholder={t('changeNotePlaceholder')}
                    />
                  </div>

                  {changeError && (
                    <div
                      role="alert"
                      className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3 py-2 text-xs font-medium text-danger-fg"
                    >
                      {changeError}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" disabled={submittingChange}>
                      {submittingChange ? t('changeSubmitting') : t('changeSubmit')}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowChangeForm(false)}
                    >
                      ✕
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
