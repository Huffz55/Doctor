'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect } from '@/components/ui/input';
import type { Locale } from '@/lib/db/types';
import {
  findBlockingEntryForDate,
  getBlockedDateMessage,
  type BlockedDateItem,
} from '@/lib/scheduling/clinic-dates';
import type { SpecialtySummaryDTO } from '@/modules/clinical-cms';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type {
  AppointmentCreatedDTO,
  ConsultationType,
  SchedulingOptionsDTO,
  TimeWindow,
} from '@/modules/scheduling';
import { cn } from '@/lib/utils';
import { MultiStepIntakeForm, type IntakeFormMode } from './multi-step-intake-form';
import { PostBookingConfirmation } from './post-booking-confirmation';
import { RegionalWaitlistTrigger } from './regional-waitlist-modal';
import { TurnstileField } from './turnstile-field';

interface QuickBookingFlowProps {
  locale: Locale;
  options: SchedulingOptionsDTO;
  specialties: SpecialtySummaryDTO[];
  intakeSchema: IntakeSchemaDefinition;
  consentVersion: string;
  turnstileSiteKey: string;
  nonce?: string;
  devBypassTurnstile?: boolean;
  initialType?: ConsultationType;
  initialLocationSlug?: string;
  initialSpecialtySlug?: string;
  initialDate?: string;
  enablePhotoIntake?: boolean;
}

function splitWindowLabel(label: string): [string, string | null] {
  if (label.includes(' · ')) {
    const [head, hours] = label.split(' · ');
    return head && hours ? [head, hours] : [label, null];
  }
  const match = /^(.*?)\s*\((.+)\)$/.exec(label);
  return match && match[1] && match[2] ? [match[1], match[2]] : [label, null];
}

function formatLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNextWeekdayDate(
  allowedIsoWeekdays: number[],
  blockedDates?: readonly BlockedDateItem[],
  consultationType: ConsultationType = 'in_clinic'
): string {
  const allowed = allowedIsoWeekdays.length > 0 ? allowedIsoWeekdays : [1, 2, 3, 4, 5];
  const cursor = new Date();
  cursor.setDate(cursor.getDate() + 1);
  for (let i = 0; i < 45; i++) {
    const js = cursor.getDay();
    const iso = js === 0 ? 7 : js;
    const dateIso = formatLocalIsoDate(cursor);
    if (
      allowed.includes(iso) &&
      !findBlockingEntryForDate(blockedDates, dateIso, consultationType)
    ) {
      return dateIso;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return formatLocalIsoDate(cursor);
}

export function QuickBookingFlow({
  locale,
  options,
  specialties,
  intakeSchema,
  consentVersion,
  turnstileSiteKey,
  nonce,
  devBypassTurnstile = false,
  initialType,
  initialLocationSlug,
  initialSpecialtySlug,
  initialDate,
  enablePhotoIntake = true,
}: QuickBookingFlowProps) {
  const t = useTranslations('booking');
  const tErrors = useTranslations('errors');

  const resolvedInitialType: ConsultationType =
    initialType && options.enabledConsultationTypes.includes(initialType)
      ? initialType
      : (options.enabledConsultationTypes[0] ?? 'in_clinic');

  const initialLocation = useMemo(() => {
    if (resolvedInitialType === 'regional') {
      return (
        options.regionalLocations.find((l) => l.slug === initialLocationSlug) ??
        options.regionalLocations[0] ??
        options.primaryLocation
      );
    }
    if (resolvedInitialType === 'online' && options.onlineLocation) {
      return options.onlineLocation;
    }
    return options.primaryLocation;
  }, [options, resolvedInitialType, initialLocationSlug]);

  const initialSpecialty = specialties.find((s) => s.slug === initialSpecialtySlug);

  const [consultationType, setConsultationType] = useState<ConsultationType>(resolvedInitialType);
  const [locationId, setLocationId] = useState<string>(initialLocation?.id ?? '');
  const [specialtyId, setSpecialtyId] = useState<string>(initialSpecialty?.id ?? '');
  const [preferredDate, setPreferredDate] = useState<string>(
    initialDate ??
      (resolvedInitialType === 'regional'
        ? (options.upcomingRegionalVisits.find(
            (v) =>
              v.locationId === initialLocation?.id &&
              !findBlockingEntryForDate(options.blockedDates, v.visitDate, 'regional')
          )?.visitDate ??
          getNextWeekdayDate(
            initialLocation?.recurringWeekdays ?? [6],
            options.blockedDates,
            'regional'
          ))
        : getNextWeekdayDate(
            initialLocation?.recurringWeekdays ?? [1, 2, 3, 4, 5],
            options.blockedDates,
            resolvedInitialType
          ))
  );
  const [regionalVisitDateId, setRegionalVisitDateId] = useState<string | null>(
    resolvedInitialType === 'regional'
      ? (options.upcomingRegionalVisits.find(
          (v) => v.locationId === initialLocation?.id && v.visitDate === (initialDate ?? '')
        )?.id ??
          options.upcomingRegionalVisits.find((v) => v.locationId === initialLocation?.id)?.id ??
          null)
      : null
  );
  const [preferredTimeWindow, setPreferredTimeWindow] = useState<TimeWindow>('morning');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [turnstileToken, setTurnstileToken] = useState(
    devBypassTurnstile ? 'dev-bypass-token' : ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Post-booking state (token lives strictly in client memory, never URL params)
  const [created, setCreated] = useState<AppointmentCreatedDTO | null>(null);
  const [optionalIntakeMode, setOptionalIntakeMode] = useState<IntakeFormMode | null>(null);

  const handleTypeChange = (nextType: ConsultationType) => {
    setConsultationType(nextType);
    setFormError(null);
    if (nextType === 'in_clinic' && options.primaryLocation) {
      setLocationId(options.primaryLocation.id);
      setRegionalVisitDateId(null);
      setPreferredDate(
        getNextWeekdayDate(
          options.primaryLocation.recurringWeekdays,
          options.blockedDates,
          'in_clinic'
        )
      );
    } else if (nextType === 'regional' && options.regionalLocations[0]) {
      const firstLoc = options.regionalLocations[0];
      setLocationId(firstLoc.id);
      const nextVisit = options.upcomingRegionalVisits.find(
        (v) =>
          v.locationId === firstLoc.id &&
          !findBlockingEntryForDate(options.blockedDates, v.visitDate, 'regional')
      );
      setRegionalVisitDateId(nextVisit?.id ?? null);
      setPreferredDate(
        nextVisit?.visitDate ??
          getNextWeekdayDate(firstLoc.recurringWeekdays, options.blockedDates, 'regional')
      );
    } else if (nextType === 'online' && options.onlineLocation) {
      setLocationId(options.onlineLocation.id);
      setRegionalVisitDateId(null);
      setPreferredDate(
        getNextWeekdayDate(options.onlineLocation.recurringWeekdays, options.blockedDates, 'online')
      );
    }
  };

  const handleRegionalLocationChange = (nextLocationId: string) => {
    setLocationId(nextLocationId);
    const loc = options.regionalLocations.find((l) => l.id === nextLocationId);
    const nextVisit = options.upcomingRegionalVisits.find(
      (v) =>
        v.locationId === nextLocationId &&
        !findBlockingEntryForDate(options.blockedDates, v.visitDate, 'regional')
    );
    setRegionalVisitDateId(nextVisit?.id ?? null);
    setPreferredDate(
      nextVisit?.visitDate ??
        getNextWeekdayDate(loc?.recurringWeekdays ?? [6], options.blockedDates, 'regional')
    );
  };

  const regionalDatesForSelectedCity = useMemo(
    () => options.upcomingRegionalVisits.filter((v) => v.locationId === locationId),
    [options.upcomingRegionalVisits, locationId]
  );

  const blockedDateMatch = useMemo(
    () => findBlockingEntryForDate(options.blockedDates, preferredDate, consultationType),
    [options.blockedDates, preferredDate, consultationType]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errors: Record<string, string> = {};

    if (patientName.trim().length < 2) errors.patientName = tErrors('nameRequired');
    if (patientPhone.trim().length < 7) errors.patientPhone = tErrors('phoneRequired');
    if (!preferredDate) errors.preferredDate = tErrors('dateRequired');
    if (blockedDateMatch) errors.preferredDate = getBlockedDateMessage(locale);
    if (!devBypassTurnstile && !turnstileToken)
      errors.turnstileToken = tErrors('turnstileRequired');

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: patientName.trim(),
          patientPhone: patientPhone.trim(),
          consultationType,
          locationId,
          specialtyId: specialtyId || null,
          regionalVisitDateId: consultationType === 'regional' ? regionalVisitDateId : null,
          preferredDate,
          preferredTimeWindow,
          locale,
          turnstileToken,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        message?: string;
        fieldErrors?: Record<string, string>;
        data?: AppointmentCreatedDTO;
      };

      if (!res.ok || !data.ok || !data.data) {
        if (res.status === 429) {
          setFormError(tErrors('rateLimited'));
        } else if (res.status === 409 && data.code === 'DATE_BLOCKED') {
          const msg = data.message || getBlockedDateMessage(locale);
          setFormError(msg);
          setFieldErrors({ preferredDate: msg });
        } else if (data.code === 'TURNSTILE_FAILED') {
          setFormError(tErrors('turnstileRequired'));
        } else {
          setFormError(tErrors('validationFailed'));
          if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        }
        return;
      }

      setCreated(data.data);
    } catch {
      setFormError(tErrors('generic'));
    } finally {
      setSubmitting(false);
    }
  };

  if (created && optionalIntakeMode) {
    return (
      <MultiStepIntakeForm
        locale={locale}
        source="post_booking"
        specialtySlug={created.summary.specialtySlug ?? 'dermatologiya'}
        schema={intakeSchema}
        consentVersion={consentVersion}
        turnstileSiteKey={turnstileSiteKey}
        nonce={nonce}
        devBypassTurnstile={devBypassTurnstile}
        intakeLinkToken={created.intakeLinkToken}
        linkedReferenceCode={created.referenceCode}
        initialMode={enablePhotoIntake ? optionalIntakeMode : 'full'}
        enablePhotoIntake={enablePhotoIntake}
      />
    );
  }

  if (created) {
    return (
      <PostBookingConfirmation
        created={created}
        enablePhotoIntake={enablePhotoIntake}
        onStartQuickPhoto={() => setOptionalIntakeMode('quick_photo')}
        onStartOptionalIntake={() => setOptionalIntakeMode('full')}
      />
    );
  }

  const timeWindows: TimeWindow[] = ['morning', 'midday', 'afternoon', 'any'];

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-3 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-4 lg:p-5"
    >
      {/* Consultation Type */}
      {options.enabledConsultationTypes.length > 1 && (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-ink">{t('consultationType')}</legend>
          <div
            className={cn(
              'grid grid-cols-1 gap-2.5',
              options.enabledConsultationTypes.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            )}
          >
            {options.enabledConsultationTypes.map((type) => (
              <button
                key={type}
                type="button"
                data-testid={`consultation-type-${type}`}
                aria-pressed={consultationType === type}
                onClick={() => handleTypeChange(type)}
                className={cn(
                  'flex min-h-[48px] items-center rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left text-[13px] leading-snug font-medium transition-colors cursor-pointer',
                  consultationType === type
                    ? 'border-primary bg-primary-subtle text-primary shadow-[0_1px_2px_rgba(9,34,53,0.06)]'
                    : 'border-border-strong bg-surface-elevated text-ink-secondary hover:border-primary/70 hover:text-ink'
                )}
              >
                {t(`types.${type}`)}
              </button>
            ))}
          </div>
          {consultationType === 'online' && (
            <p className="rounded-[var(--radius-md)] border border-hairline bg-surface-subtle px-3 py-2 text-xs leading-relaxed text-ink-secondary">
              {t('onlineNote')}
            </p>
          )}
        </fieldset>
      )}

      {/* Regional City selector (only when regional chosen) */}
      {consultationType === 'regional' && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="booking-location">{t('location')}</Label>
            {(() => {
              const selectedLoc =
                options.regionalLocations.find((l) => l.id === locationId) ??
                options.regionalLocations[0];
              return selectedLoc ? (
                <RegionalWaitlistTrigger
                  citySlug={selectedLoc.slug}
                  cityName={selectedLoc.city}
                  locale={locale}
                  turnstileSiteKey={turnstileSiteKey}
                  devBypassTurnstile={devBypassTurnstile}
                  nonce={nonce}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline"
                />
              ) : null;
            })()}
          </div>
          <NativeSelect
            id="booking-location"
            value={locationId}
            onChange={(e) => handleRegionalLocationChange(e.target.value)}
            className="min-h-[44px] sm:min-h-0 sm:h-10 lg:h-10"
          >
            {options.regionalLocations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.city} — {loc.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}

      {/* Name & Phone */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="booking-name">{t('patientName')}</Label>
          <Input
            id="booking-name"
            name="patientName"
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder={t('patientNamePlaceholder')}
            aria-invalid={Boolean(fieldErrors.patientName)}
            aria-describedby={fieldErrors.patientName ? 'booking-name-error' : undefined}
            className="min-h-[44px] sm:min-h-0 sm:h-10 lg:h-10"
            required
          />
          {fieldErrors.patientName && (
            <p id="booking-name-error" role="alert" className="text-xs font-medium text-danger-fg">
              {fieldErrors.patientName}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="booking-phone">{t('patientPhone')}</Label>
          <Input
            id="booking-phone"
            name="patientPhone"
            type="tel"
            value={patientPhone}
            onChange={(e) => setPatientPhone(e.target.value)}
            placeholder={t('patientPhonePlaceholder')}
            aria-invalid={Boolean(fieldErrors.patientPhone)}
            aria-describedby={fieldErrors.patientPhone ? 'booking-phone-error' : undefined}
            className="min-h-[44px] sm:min-h-0 sm:h-10 lg:h-10 font-mono tabular-nums"
            required
          />
          {fieldErrors.patientPhone && (
            <p id="booking-phone-error" role="alert" className="text-xs font-medium text-danger-fg">
              {fieldErrors.patientPhone}
            </p>
          )}
        </div>
      </div>

      {/* Preferred Date & Optional Specialty */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="booking-date">{t('preferredDate')}</Label>
          {consultationType === 'regional' && regionalDatesForSelectedCity.length > 0 ? (
            <NativeSelect
              id="booking-date"
              value={preferredDate}
              onChange={(e) => {
                const dateVal = e.target.value;
                setPreferredDate(dateVal);
                const matched = regionalDatesForSelectedCity.find((v) => v.visitDate === dateVal);
                setRegionalVisitDateId(matched?.id ?? null);
              }}
              className="min-h-[44px] sm:min-h-0 sm:h-10 lg:h-10 font-mono tabular-nums"
            >
              {regionalDatesForSelectedCity.map((visit) => (
                <option key={visit.id} value={visit.visitDate}>
                  {visit.visitDate} · {visit.startTime}–{visit.endTime}
                </option>
              ))}
            </NativeSelect>
          ) : (
            <Input
              id="booking-date"
              name="preferredDate"
              type="date"
              value={preferredDate}
              onChange={(e) => {
                setPreferredDate(e.target.value);
                setRegionalVisitDateId(null);
              }}
              aria-invalid={Boolean(fieldErrors.preferredDate)}
              aria-describedby={fieldErrors.preferredDate ? 'booking-date-error' : undefined}
              className="min-h-[44px] sm:min-h-0 sm:h-10 lg:h-10 font-mono tabular-nums"
              required
            />
          )}
          {blockedDateMatch && (
            <p
              id="booking-date-blocked"
              data-testid="booking-blocked-date-notice"
              role="alert"
              className="rounded-[var(--radius-sm)] border border-warning-fg/25 bg-warning-bg px-2.5 py-1.5 text-xs font-medium text-warning-fg"
            >
              {getBlockedDateMessage(locale)}
            </p>
          )}
          {!blockedDateMatch && fieldErrors.preferredDate && (
            <p id="booking-date-error" role="alert" className="text-xs font-medium text-danger-fg">
              {fieldErrors.preferredDate}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="booking-specialty">{t('specialty')}</Label>
          <NativeSelect
            id="booking-specialty"
            value={specialtyId}
            onChange={(e) => setSpecialtyId(e.target.value)}
            className="min-h-[44px] sm:min-h-0 sm:h-10 lg:h-10"
          >
            <option value="">{t('specialtyAny')}</option>
            {specialties.map((spec) => (
              <option key={spec.id} value={spec.id}>
                {spec.title}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {/* Preferred Time Window */}
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium text-ink">{t('preferredWindow')}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {timeWindows.map((win) => (
            <button
              key={win}
              type="button"
              aria-pressed={preferredTimeWindow === win}
              onClick={() => setPreferredTimeWindow(win)}
              className={cn(
                'flex min-h-[44px] flex-col justify-center rounded-[var(--radius-md)] border px-3 py-1.5 text-left text-[13px] leading-tight font-medium transition-colors cursor-pointer',
                preferredTimeWindow === win
                  ? 'border-primary bg-primary-subtle text-primary'
                  : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary'
              )}
            >
              {(() => {
                const [label, hours] = splitWindowLabel(t(`windows.${win}`));
                return (
                  <>
                    <span>{label}</span>
                    {hours && (
                      <span className="mt-0.5 font-mono text-xs font-normal opacity-80 tabular-nums">
                        {hours}
                      </span>
                    )}
                  </>
                );
              })()}
            </button>
          ))}
        </div>
      </fieldset>

      {formError && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg p-3 text-sm text-danger-fg"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col gap-3 pt-0.5 sm:flex-row sm:items-center sm:justify-between">
        <TurnstileField
          siteKey={turnstileSiteKey}
          locale={locale}
          nonce={nonce}
          devBypass={devBypassTurnstile}
          onToken={setTurnstileToken}
          error={fieldErrors.turnstileToken}
        />

        <Button
          type="submit"
          size="lg"
          disabled={submitting || Boolean(blockedDateMatch)}
          data-testid="booking-submit-btn"
          className={cn(
            'min-h-[46px] w-full',
            !devBypassTurnstile && 'sm:w-auto sm:shrink-0 sm:px-6'
          )}
        >
          {submitting ? t('submitting') : t('submit')}
        </Button>
      </div>
    </form>
  );
}
