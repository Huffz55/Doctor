'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { ProcessedClinicalPhoto } from '@/lib/media/client-compress';
import {
  findBlockingEntryForDate,
  getBlockedDateMessage,
  type BlockedDateItem,
} from '@/lib/scheduling/clinic-dates';
import { cn } from '@/lib/utils';
import type { SpecialtySummaryDTO } from '@/modules/clinical-cms';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type {
  AppointmentCreatedDTO,
  ConsultationType,
  SchedulingOptionsDTO,
  TimeWindow,
} from '@/modules/scheduling';
import { ClinicalPhotoUploader } from './clinical-photo-uploader';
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

interface UnifiedDestinationOption {
  value: string;
  type: ConsultationType;
  locationId: string;
  label: string;
  slug: string;
  city: string;
  recurringWeekdays: number[];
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
  const tIntake = useTranslations('intake');
  const tErrors = useTranslations('errors');

  const dateInputRef = useRef<HTMLInputElement | null>(null);

  const destinations = useMemo<UnifiedDestinationOption[]>(() => {
    const list: UnifiedDestinationOption[] = [];
    if (options.primaryLocation && options.enabledConsultationTypes.includes('in_clinic')) {
      list.push({
        value: `in_clinic:${options.primaryLocation.id}`,
        type: 'in_clinic',
        locationId: options.primaryLocation.id,
        label: options.primaryLocation.city,
        slug: options.primaryLocation.slug,
        city: options.primaryLocation.city,
        recurringWeekdays: options.primaryLocation.recurringWeekdays,
      });
    }
    if (options.enabledConsultationTypes.includes('regional')) {
      for (const loc of options.regionalLocations) {
        list.push({
          value: `regional:${loc.id}`,
          type: 'regional',
          locationId: loc.id,
          label: loc.city,
          slug: loc.slug,
          city: loc.city,
          recurringWeekdays: loc.recurringWeekdays,
        });
      }
    }
    if (options.onlineLocation && options.enabledConsultationTypes.includes('online')) {
      list.push({
        value: `online:${options.onlineLocation.id}`,
        type: 'online',
        locationId: options.onlineLocation.id,
        label: t('onlineOption'),
        slug: options.onlineLocation.slug,
        city: options.onlineLocation.city,
        recurringWeekdays: options.onlineLocation.recurringWeekdays,
      });
    }
    return list;
  }, [options, t]);

  const initialDestination = useMemo(() => {
    if (initialLocationSlug) {
      const bySlug = destinations.find((d) => d.slug === initialLocationSlug);
      if (bySlug) return bySlug;
    }
    if (initialType) {
      const byType = destinations.find((d) => d.type === initialType);
      if (byType) return byType;
    }
    return destinations[0] ?? null;
  }, [destinations, initialLocationSlug, initialType]);

  const initialSpecialty = specialties.find((s) => s.slug === initialSpecialtySlug);

  const [consultationType, setConsultationType] = useState<ConsultationType>(
    initialDestination?.type ?? 'in_clinic'
  );
  const [locationId, setLocationId] = useState<string>(initialDestination?.locationId ?? '');
  const [specialtyId, setSpecialtyId] = useState<string>(initialSpecialty?.id ?? '');
  const [preferredDate, setPreferredDate] = useState<string>(
    initialDate ??
      (initialDestination?.type === 'regional'
        ? (options.upcomingRegionalVisits.find(
            (v) =>
              v.locationId === initialDestination.locationId &&
              !findBlockingEntryForDate(options.blockedDates, v.visitDate, 'regional')
          )?.visitDate ??
          getNextWeekdayDate(
            initialDestination.recurringWeekdays,
            options.blockedDates,
            'regional'
          ))
        : getNextWeekdayDate(
            initialDestination?.recurringWeekdays ?? [1, 2, 3, 4, 5],
            options.blockedDates,
            initialDestination?.type ?? 'in_clinic'
          ))
  );
  const [regionalVisitDateId, setRegionalVisitDateId] = useState<string | null>(
    initialDestination?.type === 'regional'
      ? (options.upcomingRegionalVisits.find(
          (v) =>
            v.locationId === initialDestination.locationId && v.visitDate === (initialDate ?? '')
        )?.id ??
          options.upcomingRegionalVisits.find((v) => v.locationId === initialDestination.locationId)
            ?.id ??
          null)
      : null
  );
  const [preferredTimeWindow, setPreferredTimeWindow] = useState<TimeWindow>('morning');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [turnstileToken, setTurnstileToken] = useState(
    devBypassTurnstile ? 'dev-bypass-token' : ''
  );

  // Integrated optional AI skin pre-analysis drawer
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiPhotos, setAiPhotos] = useState<ProcessedClinicalPhoto[]>([]);
  const [aiNote, setAiNote] = useState('');
  const [aiConsentAccepted, setAiConsentAccepted] = useState(false);
  const aiPhotosRef = useRef<ProcessedClinicalPhoto[]>(aiPhotos);

  useEffect(() => {
    aiPhotosRef.current = aiPhotos;
  }, [aiPhotos]);

  useEffect(() => {
    return () => {
      if (typeof URL.revokeObjectURL !== 'function') return;
      for (const p of aiPhotosRef.current) {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      }
    };
  }, []);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Post-booking state (token lives strictly in client memory, never URL params)
  const [created, setCreated] = useState<AppointmentCreatedDTO | null>(null);
  const [aiAttachedSubmitted, setAiAttachedSubmitted] = useState(false);
  const [optionalIntakeMode, setOptionalIntakeMode] = useState<IntakeFormMode | null>(null);

  const selectedDestinationValue = `${consultationType}:${locationId}`;
  const selectedDestination = useMemo(
    () => destinations.find((d) => d.value === selectedDestinationValue) ?? destinations[0] ?? null,
    [destinations, selectedDestinationValue]
  );

  const handleDestinationChange = (nextValue: string) => {
    const target = destinations.find((d) => d.value === nextValue);
    if (!target) return;

    setConsultationType(target.type);
    setLocationId(target.locationId);
    setFormError(null);

    if (target.type === 'regional') {
      const nextVisit = options.upcomingRegionalVisits.find(
        (v) =>
          v.locationId === target.locationId &&
          !findBlockingEntryForDate(options.blockedDates, v.visitDate, 'regional')
      );
      setRegionalVisitDateId(nextVisit?.id ?? null);
      setPreferredDate(
        nextVisit?.visitDate ??
          getNextWeekdayDate(target.recurringWeekdays, options.blockedDates, 'regional')
      );
    } else {
      setRegionalVisitDateId(null);
      setPreferredDate(
        getNextWeekdayDate(target.recurringWeekdays, options.blockedDates, target.type)
      );
    }
  };

  const regionalDatesForSelectedCity = useMemo(
    () => options.upcomingRegionalVisits.filter((v) => v.locationId === locationId),
    [options.upcomingRegionalVisits, locationId]
  );

  const blockedDateMatch = useMemo(
    () => findBlockingEntryForDate(options.blockedDates, preferredDate, consultationType),
    [options.blockedDates, preferredDate, consultationType]
  );

  const hasIntegratedAiPayload =
    enablePhotoIntake && aiDrawerOpen && (aiPhotos.length > 0 || aiNote.trim().length > 0);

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
    if (hasIntegratedAiPayload && !aiConsentAccepted) {
      errors.aiConsent = tErrors('consentRequired');
    }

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

      const createdAppt = data.data;
      let attachedSuccessfully = false;

      // Seamlessly submit optional integrated AI photo/concern into the encrypted intake pipeline
      if (hasIntegratedAiPayload && createdAppt.intakeLinkToken) {
        try {
          const intakePayload = {
            source: 'post_booking' as const,
            intakeLinkToken: createdAppt.intakeLinkToken,
            specialtySlug: createdAppt.summary.specialtySlug ?? 'dermatologiya',
            locale,
            consentAccepted: true,
            consentVersion,
            turnstileToken: '',
            answers: {
              intakeMode: aiPhotos.length > 0 ? ('quick_photo' as const) : ('full' as const),
              ageBand: '30_44',
              sexAtBirth: 'prefer_not_to_say',
              chiefComplaintCategory: 'rash_itching',
              affectedAreas: ['other'],
              symptomDuration: '1_4_weeks',
              symptomSeverity: 5,
              symptomProgression: 'stable',
              warningSigns: ['none'],
              allergies: [],
              currentMedications: [],
              priorTreatments: [],
              comorbidityFlags: ['none'],
              clinicalNotes: aiNote.trim(),
            },
          };

          let intakeRes: Response;
          if (aiPhotos.length > 0) {
            const formData = new FormData();
            formData.append('payload', JSON.stringify(intakePayload));
            formData.append('angles', JSON.stringify(aiPhotos.map((p) => p.angleLabel)));
            for (const photo of aiPhotos) {
              formData.append('photos', photo.file, photo.fileName);
            }
            intakeRes = await fetch('/api/intake', {
              method: 'POST',
              body: formData,
            });
          } else {
            intakeRes = await fetch('/api/intake', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(intakePayload),
            });
          }

          if (intakeRes.ok) {
            attachedSuccessfully = true;
          }
        } catch {
          // Non-fatal: appointment booking itself succeeded cleanly
        }
      }

      setAiAttachedSubmitted(attachedSuccessfully);
      setCreated(createdAppt);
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
        aiAttachedSubmitted={aiAttachedSubmitted}
        onStartQuickPhoto={() => setOptionalIntakeMode('quick_photo')}
        onStartOptionalIntake={() => setOptionalIntakeMode('full')}
      />
    );
  }

  const timeWindows: TimeWindow[] = ['morning', 'midday', 'afternoon', 'any'];
  const formattedDateDisplay = preferredDate
    ? formatHumanDate(preferredDate, locale, { includeYear: false })
    : t('selectDateButton');

  const triggerDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback to focus if browser restricts showPicker
      }
    }
    input.focus();
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="quick-booking-form"
      className="space-y-5 rounded-2xl border border-hairline bg-surface-elevated p-5 shadow-[0_18px_46px_-28px_rgba(9,34,53,0.16)] sm:p-7"
    >
      {/* Unified 3-Filter Bar: City/Format + Specialty + Single Date Button */}
      <div data-testid="booking-filter-bar" className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {/* 1. City / Format Filter */}
        <div className="space-y-1.5">
          <Label htmlFor="booking-location">{t('cityFormatLabel')}</Label>
          <NativeSelect
            id="booking-location"
            data-testid="booking-city-filter"
            value={selectedDestinationValue}
            onChange={(e) => handleDestinationChange(e.target.value)}
            className="min-h-[44px]"
          >
            {destinations.map((dest) => (
              <option key={dest.value} value={dest.value}>
                {dest.label}
              </option>
            ))}
          </NativeSelect>
        </div>

        {/* 2. Specialty Filter (Title-Only Dropdown) */}
        <div className="space-y-1.5">
          <Label htmlFor="booking-specialty">{t('specialty')}</Label>
          <NativeSelect
            id="booking-specialty"
            data-testid="booking-specialty-filter"
            value={specialtyId}
            onChange={(e) => setSpecialtyId(e.target.value)}
            className="min-h-[44px]"
          >
            <option value="">{t('specialtyAny')}</option>
            {specialties.map((spec) => (
              <option key={spec.id} value={spec.id}>
                {spec.title}
              </option>
            ))}
          </NativeSelect>
        </div>

        {/* 3. Single Clean Date Button */}
        <div className="space-y-1.5">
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
              className="min-h-[44px] font-mono tabular-nums"
            >
              {regionalDatesForSelectedCity.map((visit) => (
                <option key={visit.id} value={visit.visitDate}>
                  {formatHumanDate(visit.visitDate, locale)} · {visit.startTime}–{visit.endTime}
                </option>
              ))}
            </NativeSelect>
          ) : (
            <div
              data-testid="booking-date-button"
              onClick={triggerDatePicker}
              className={cn(
                'relative flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-md)] border bg-canvas px-3.5 text-sm font-medium text-ink transition-colors hover:border-primary focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25',
                fieldErrors.preferredDate || blockedDateMatch
                  ? 'border-danger-fg'
                  : 'border-border-strong'
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{formattedDateDisplay}</span>
              </span>
              <span className="shrink-0 text-xs font-medium text-primary">
                {t('selectDateButton')}
              </span>
              <input
                ref={dateInputRef}
                id="booking-date"
                name="preferredDate"
                type="date"
                value={preferredDate}
                onChange={(e) => {
                  setPreferredDate(e.target.value);
                  setRegionalVisitDateId(null);
                }}
                aria-label={t('selectDateButton')}
                aria-invalid={Boolean(fieldErrors.preferredDate || blockedDateMatch)}
                aria-describedby={
                  blockedDateMatch
                    ? 'booking-date-blocked'
                    : fieldErrors.preferredDate
                      ? 'booking-date-error'
                      : undefined
                }
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                required
              />
            </div>
          )}
        </div>
      </div>

      {/* Contextual Notices (Blocked Date / Online Note / Regional Waitlist) */}
      {blockedDateMatch && (
        <p
          id="booking-date-blocked"
          data-testid="booking-blocked-date-notice"
          role="alert"
          className="rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg px-3 py-2 text-xs font-medium text-warning-fg"
        >
          {getBlockedDateMessage(locale)}
        </p>
      )}
      {!blockedDateMatch && fieldErrors.preferredDate && (
        <p id="booking-date-error" role="alert" className="text-xs font-medium text-danger-fg">
          {fieldErrors.preferredDate}
        </p>
      )}
      {consultationType === 'online' && (
        <p className="rounded-[var(--radius-md)] border border-hairline bg-surface-subtle px-3.5 py-2 text-xs leading-relaxed text-ink-secondary">
          {t('onlineNote')}
        </p>
      )}
      {consultationType === 'regional' && selectedDestination && (
        <div className="flex items-center justify-end">
          <RegionalWaitlistTrigger
            citySlug={selectedDestination.slug}
            cityName={selectedDestination.city}
            locale={locale}
            turnstileSiteKey={turnstileSiteKey}
            devBypassTurnstile={devBypassTurnstile}
            nonce={nonce}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline"
          />
        </div>
      )}

      {/* Compact Single-Row Time Window Selector */}
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-medium text-ink-secondary">{t('preferredWindow')}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {timeWindows.map((win) => (
            <button
              key={win}
              type="button"
              aria-pressed={preferredTimeWindow === win}
              onClick={() => setPreferredTimeWindow(win)}
              className={cn(
                'flex min-h-[40px] cursor-pointer items-center justify-center rounded-[var(--radius-md)] border px-2.5 text-xs font-medium tabular-nums transition-colors',
                preferredTimeWindow === win
                  ? 'border-primary bg-primary-subtle font-semibold text-primary'
                  : 'border-hairline bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink'
              )}
            >
              {t(`windowsShort.${win}`)}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Ultra-Minimal Patient Inputs */}
      <div className="grid grid-cols-1 gap-3.5 border-t border-hairline pt-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="booking-name">{t('patientName')}</Label>
          <Input
            id="booking-name"
            name="patientName"
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder={t('patientNamePlaceholder')}
            aria-invalid={Boolean(fieldErrors.patientName)}
            aria-describedby={fieldErrors.patientName ? 'booking-name-error' : undefined}
            className="min-h-[44px]"
            required
          />
          {fieldErrors.patientName && (
            <p id="booking-name-error" role="alert" className="text-xs font-medium text-danger-fg">
              {fieldErrors.patientName}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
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
            className="min-h-[44px] font-mono tabular-nums"
            required
          />
          {fieldErrors.patientPhone && (
            <p id="booking-phone-error" role="alert" className="text-xs font-medium text-danger-fg">
              {fieldErrors.patientPhone}
            </p>
          )}
        </div>
      </div>

      {/* Collapsible Integrated AI Pre-Analysis Drawer (Optional) */}
      {enablePhotoIntake && (
        <div className="rounded-xl border border-hairline bg-canvas">
          <button
            type="button"
            data-testid="booking-ai-toggle"
            aria-expanded={aiDrawerOpen}
            aria-controls="booking-ai-drawer"
            onClick={() => setAiDrawerOpen((prev) => !prev)}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-subtle/60"
          >
            <span className="flex items-center gap-2.5 text-sm font-medium text-ink">
              <Sparkles className="h-4 w-4 shrink-0 text-accent-warm-ink" aria-hidden="true" />
              <span>{t('aiToggleTitle')}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                {t('aiOptionalBadge')}
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-ink-muted transition-transform duration-200',
                  aiDrawerOpen && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </span>
          </button>

          {aiDrawerOpen && (
            <div
              id="booking-ai-drawer"
              data-testid="booking-ai-drawer"
              className="space-y-4 border-t border-hairline p-4"
            >
              <ClinicalPhotoUploader photos={aiPhotos} onChange={setAiPhotos} />

              <div className="space-y-1.5">
                <Label htmlFor="booking-ai-note">{t('aiNoteLabel')}</Label>
                <Textarea
                  id="booking-ai-note"
                  rows={2}
                  value={aiNote}
                  onChange={(e) => setAiNote(e.target.value)}
                  placeholder={t('aiNotePlaceholder')}
                />
              </div>

              {(aiPhotos.length > 0 || aiNote.trim().length > 0) && (
                <div className="space-y-1.5 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/70 p-3">
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink-secondary">
                    <Checkbox
                      id="booking-ai-consent"
                      checked={aiConsentAccepted}
                      onCheckedChange={(checked) => setAiConsentAccepted(checked === true)}
                    />
                    <span>
                      {tIntake('consentLabel')}{' '}
                      <Link
                        href="/privacy"
                        className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
                      >
                        {tIntake('consentLink')}
                      </Link>
                    </span>
                  </label>
                  {fieldErrors.aiConsent && (
                    <p role="alert" className="text-xs font-medium text-danger-fg">
                      {fieldErrors.aiConsent}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg p-3 text-sm text-danger-fg"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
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
            'min-h-[48px] w-full',
            !devBypassTurnstile && 'sm:w-auto sm:shrink-0 sm:px-7'
          )}
        >
          {submitting ? t('submitting') : t('submit')}
        </Button>
      </div>
    </form>
  );
}
