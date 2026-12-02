'use client';

import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import { cn } from '@/lib/utils';
import { TurnstileField } from './turnstile-field';

interface MultiStepIntakeFormProps {
  locale: Locale;
  source: 'post_booking' | 'standalone';
  specialtySlug: string;
  schema: IntakeSchemaDefinition;
  consentVersion: string;
  turnstileSiteKey: string;
  nonce?: string;
  devBypassTurnstile?: boolean;
  intakeLinkToken?: string;
  linkedReferenceCode?: string;
}

function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
}

export function MultiStepIntakeForm({
  locale,
  source,
  specialtySlug,
  schema,
  consentVersion,
  turnstileSiteKey,
  nonce,
  devBypassTurnstile = false,
  intakeLinkToken,
  linkedReferenceCode,
}: MultiStepIntakeFormProps) {
  const tIntake = useTranslations('intake');
  const tBooking = useTranslations('booking');
  const tErrors = useTranslations('errors');

  const formRef = useRef<HTMLFormElement | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Standalone identity fields (never shown on post_booking)
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [referenceCodeProvided, setReferenceCodeProvided] = useState('');

  // Structured clinical answers
  const [ageBand, setAgeBand] = useState('30_44');
  const [sexAtBirth, setSexAtBirth] = useState('prefer_not_to_say');
  const [chiefComplaintCategory, setChiefComplaintCategory] = useState('rash_itching');
  const [affectedAreas, setAffectedAreas] = useState<string[]>([]);
  const [symptomDuration, setSymptomDuration] = useState('1_4_weeks');
  const [symptomSeverity, setSymptomSeverity] = useState(5);
  const [symptomProgression, setSymptomProgression] = useState('stable');
  const [warningSigns, setWarningSigns] = useState<string[]>(['none']);
  const [allergiesText, setAllergiesText] = useState('');
  const [medicationsText, setMedicationsText] = useState('');
  const [priorTreatmentsText, setPriorTreatmentsText] = useState('');
  const [comorbidityFlags, setComorbidityFlags] = useState<string[]>(['none']);
  const [clinicalNotes, setClinicalNotes] = useState('');

  // Explicit versioned consent & Turnstile
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState(
    devBypassTurnstile ? 'dev-bypass-token' : ''
  );

  const totalSteps = schema.steps.length;
  const currentStep = schema.steps[stepIndex]!;

  const toggleMulti = (current: string[], value: string, setter: (next: string[]) => void) => {
    if (value === 'none') {
      setter(['none']);
      return;
    }
    const withoutNone = current.filter((v) => v !== 'none');
    if (withoutNone.includes(value)) {
      setter(withoutNone.filter((v) => v !== value));
    } else {
      setter([...withoutNone, value]);
    }
  };

  const validateCurrentStep = (): boolean => {
    const errors: Record<string, string> = {};
    if (stepIndex === 0) {
      if (source === 'standalone') {
        if (patientName.trim().length < 2) errors.patientName = tErrors('nameRequired');
        if (patientPhone.trim().length < 7) errors.patientPhone = tErrors('phoneRequired');
      }
      if (affectedAreas.length === 0) {
        errors.affectedAreas = tErrors('areasRequired');
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const scrollToFormTop = () => {
    formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const handleNext = () => {
    setFormError(null);
    if (!validateCurrentStep()) return;
    setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
    requestAnimationFrame(scrollToFormTop);
  };

  const handlePrev = () => {
    setFormError(null);
    setStepIndex((prev) => Math.max(0, prev - 1));
    requestAnimationFrame(scrollToFormTop);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!consentAccepted) {
      setFieldErrors({ consentAccepted: tErrors('consentRequired') });
      return;
    }

    if (!devBypassTurnstile && !turnstileToken) {
      setFieldErrors({ turnstileToken: tErrors('turnstileRequired') });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const answers = {
        ageBand,
        sexAtBirth,
        chiefComplaintCategory,
        affectedAreas,
        symptomDuration,
        symptomSeverity,
        symptomProgression,
        warningSigns,
        allergies: parseCommaList(allergiesText),
        currentMedications: parseCommaList(medicationsText),
        priorTreatments: parseCommaList(priorTreatmentsText),
        comorbidityFlags,
        clinicalNotes: clinicalNotes.trim(),
      };

      const payload =
        source === 'post_booking'
          ? {
              source: 'post_booking' as const,
              intakeLinkToken: intakeLinkToken ?? '',
              specialtySlug,
              locale,
              consentAccepted: true,
              consentVersion,
              answers,
              turnstileToken,
            }
          : {
              source: 'standalone' as const,
              specialtySlug,
              locale,
              patientName: patientName.trim(),
              patientPhone: patientPhone.trim(),
              referenceCodeProvided: referenceCodeProvided.trim() || undefined,
              consentAccepted: true,
              consentVersion,
              answers,
              turnstileToken,
            };

      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!res.ok || !data.ok) {
        if (res.status === 429) {
          setFormError(tErrors('rateLimited'));
        } else if (data.code === 'TURNSTILE_FAILED') {
          setFormError(tErrors('turnstileRequired'));
        } else {
          setFormError(tErrors('validationFailed'));
          if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        }
        return;
      }

      setSubmitted(true);
    } catch {
      setFormError(tErrors('generic'));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div
        data-testid="intake-success-card"
        className="space-y-5 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 md:p-8"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success-bg text-success-fg">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-2xl font-medium text-ink">{tIntake('successTitle')}</h2>
        </div>
        <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
          {tIntake('successBody')}
        </p>
        <div className="pt-2">
          <Button asChild>
            <Link href="/">{tIntake('backHome')}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="scroll-mt-24 space-y-8 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 md:p-8"
    >
      <div className="space-y-4 border-b border-hairline pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-mono text-xs font-medium text-primary tabular-nums">
              {tIntake('stepProgress', { current: stepIndex + 1, total: totalSteps })}
            </p>
            <h2 className="font-serif text-xl font-medium text-ink md:text-2xl">
              {resolveLocalized(currentStep.title, locale)}
            </h2>
          </div>

          {source === 'post_booking' && linkedReferenceCode && (
            <Badge variant="primary">
              {tIntake('linkedBadge', { referenceCode: linkedReferenceCode })}
            </Badge>
          )}
        </div>

        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
          aria-hidden="true"
        >
          {schema.steps.map((step, idx) => (
            <span
              key={step.id}
              className={cn(
                'h-1 rounded-full transition-colors duration-200',
                idx <= stepIndex ? 'bg-primary' : 'bg-hairline'
              )}
            />
          ))}
        </div>
      </div>

      {/* Step 1: Standalone identity (if standalone) + clinical overview */}
      {stepIndex === 0 && (
        <div className="space-y-6">
          {source === 'standalone' && (
            <div className="space-y-4 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-5">
              <p className="text-xs leading-relaxed text-ink-secondary">
                {tIntake('standaloneHint')}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="intake-name">{tBooking('patientName')}</Label>
                  <Input
                    id="intake-name"
                    name="patientName"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder={tBooking('patientNamePlaceholder')}
                    aria-invalid={Boolean(fieldErrors.patientName)}
                    aria-describedby={fieldErrors.patientName ? 'intake-name-error' : undefined}
                    required
                  />
                  {fieldErrors.patientName && (
                    <p
                      id="intake-name-error"
                      role="alert"
                      className="text-xs font-medium text-danger-fg"
                    >
                      {fieldErrors.patientName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="intake-phone">{tBooking('patientPhone')}</Label>
                  <Input
                    id="intake-phone"
                    name="patientPhone"
                    type="tel"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder={tBooking('patientPhonePlaceholder')}
                    aria-invalid={Boolean(fieldErrors.patientPhone)}
                    aria-describedby={fieldErrors.patientPhone ? 'intake-phone-error' : undefined}
                    className="font-mono tabular-nums"
                    required
                  />
                  {fieldErrors.patientPhone && (
                    <p
                      id="intake-phone-error"
                      role="alert"
                      className="text-xs font-medium text-danger-fg"
                    >
                      {fieldErrors.patientPhone}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="intake-ref">{tIntake('referenceCodeOptional')}</Label>
                <Input
                  id="intake-ref"
                  name="referenceCodeProvided"
                  value={referenceCodeProvided}
                  onChange={(e) => setReferenceCodeProvided(e.target.value)}
                  placeholder="PRV-XXXXXX"
                  className="font-mono"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {currentStep.fields
              .filter((f) => f.name === 'ageBand' || f.name === 'sexAtBirth')
              .map((field) => {
                const label = resolveLocalized(field.label, locale);
                if (field.name === 'ageBand') {
                  return (
                    <div key={field.name} className="space-y-2">
                      <Label htmlFor="field-ageBand">{label}</Label>
                      <NativeSelect
                        id="field-ageBand"
                        value={ageBand}
                        onChange={(e) => setAgeBand(e.target.value)}
                      >
                        {field.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {resolveLocalized(opt.label, locale)}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                  );
                }

                return (
                  <div key={field.name} className="space-y-2">
                    <Label htmlFor="field-sexAtBirth">{label}</Label>
                    <NativeSelect
                      id="field-sexAtBirth"
                      value={sexAtBirth}
                      onChange={(e) => setSexAtBirth(e.target.value)}
                    >
                      {field.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {resolveLocalized(opt.label, locale)}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                );
              })}
          </div>

          {currentStep.fields.map((field) => {
            const label = resolveLocalized(field.label, locale);
            if (field.name === 'ageBand' || field.name === 'sexAtBirth') {
              return null;
            }

            if (field.name === 'chiefComplaintCategory') {
              return (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor="field-chiefComplaint">{label}</Label>
                  <NativeSelect
                    id="field-chiefComplaint"
                    value={chiefComplaintCategory}
                    onChange={(e) => setChiefComplaintCategory(e.target.value)}
                  >
                    {field.options?.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {resolveLocalized(opt.label, locale)}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              );
            }

            if (field.name === 'affectedAreas') {
              return (
                <fieldset key={field.name} className="space-y-2.5">
                  <legend className="text-sm font-medium text-ink">{label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {field.options?.map((opt) => {
                      const selected = affectedAreas.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleMulti(affectedAreas, opt.value, setAffectedAreas)}
                          className={cn(
                            'inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border px-3.5 text-sm font-medium transition-colors cursor-pointer',
                            selected
                              ? 'border-primary bg-primary-subtle text-primary'
                              : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary'
                          )}
                        >
                          {resolveLocalized(opt.label, locale)}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.affectedAreas && (
                    <p role="alert" className="text-xs text-danger-fg">
                      {fieldErrors.affectedAreas}
                    </p>
                  )}
                </fieldset>
              );
            }

            return null;
          })}
        </div>
      )}

      {/* Step 2: Symptom timeline & warning signs */}
      {stepIndex === 1 && (
        <div className="space-y-6">
          {currentStep.fields.map((field) => {
            const label = resolveLocalized(field.label, locale);
            if (field.name === 'symptomDuration') {
              return (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor="field-duration">{label}</Label>
                  <NativeSelect
                    id="field-duration"
                    value={symptomDuration}
                    onChange={(e) => setSymptomDuration(e.target.value)}
                  >
                    {field.options?.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {resolveLocalized(opt.label, locale)}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              );
            }

            if (field.name === 'symptomSeverity') {
              return (
                <fieldset key={field.name} className="space-y-2.5">
                  <legend className="text-sm font-medium text-ink">{label}</legend>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        aria-pressed={symptomSeverity === num}
                        onClick={() => setSymptomSeverity(num)}
                        className={cn(
                          'inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-md)] border font-mono text-sm font-medium tabular-nums transition-colors cursor-pointer',
                          symptomSeverity === num
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary'
                        )}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </fieldset>
              );
            }

            if (field.name === 'symptomProgression') {
              return (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor="field-progression">{label}</Label>
                  <NativeSelect
                    id="field-progression"
                    value={symptomProgression}
                    onChange={(e) => setSymptomProgression(e.target.value)}
                  >
                    {field.options?.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {resolveLocalized(opt.label, locale)}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              );
            }

            if (field.name === 'warningSigns') {
              return (
                <fieldset key={field.name} className="space-y-2.5">
                  <legend className="text-sm font-medium text-ink">{label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {field.options?.map((opt) => {
                      const selected = warningSigns.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleMulti(warningSigns, opt.value, setWarningSigns)}
                          className={cn(
                            'inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border px-3.5 text-left text-sm font-medium transition-colors cursor-pointer',
                            selected
                              ? 'border-primary bg-primary-subtle text-primary'
                              : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary'
                          )}
                        >
                          {resolveLocalized(opt.label, locale)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            }

            return null;
          })}
        </div>
      )}

      {/* Step 3: History, notes, explicit versioned consent & Turnstile */}
      {stepIndex === 2 && (
        <div className="space-y-6">
          {currentStep.fields.map((field) => {
            const label = resolveLocalized(field.label, locale);
            if (field.name === 'allergies') {
              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor="field-allergies">{label}</Label>
                  <Input
                    id="field-allergies"
                    value={allergiesText}
                    onChange={(e) => setAllergiesText(e.target.value)}
                  />
                </div>
              );
            }

            if (field.name === 'currentMedications') {
              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor="field-medications">{label}</Label>
                  <Input
                    id="field-medications"
                    value={medicationsText}
                    onChange={(e) => setMedicationsText(e.target.value)}
                  />
                </div>
              );
            }

            if (field.name === 'priorTreatments') {
              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor="field-prior">{label}</Label>
                  <Input
                    id="field-prior"
                    value={priorTreatmentsText}
                    onChange={(e) => setPriorTreatmentsText(e.target.value)}
                  />
                </div>
              );
            }

            if (field.name === 'comorbidityFlags') {
              return (
                <fieldset key={field.name} className="space-y-2.5">
                  <legend className="text-sm font-medium text-ink">{label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {field.options?.map((opt) => {
                      const selected = comorbidityFlags.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            toggleMulti(comorbidityFlags, opt.value, setComorbidityFlags)
                          }
                          className={cn(
                            'inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border px-3.5 text-sm font-medium transition-colors cursor-pointer',
                            selected
                              ? 'border-primary bg-primary-subtle text-primary'
                              : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary'
                          )}
                        >
                          {resolveLocalized(opt.label, locale)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            }

            if (field.name === 'clinicalNotes') {
              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor="field-notes">{label}</Label>
                  <Textarea
                    id="field-notes"
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    maxLength={1000}
                  />
                </div>
              );
            }

            return null;
          })}

          <div className="space-y-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{tIntake('consentTitle')}</span>
            </div>
            <div className="flex items-start gap-3">
              <Checkbox
                id="intake-consent"
                checked={consentAccepted}
                onCheckedChange={(checked) => setConsentAccepted(checked === true)}
                aria-invalid={Boolean(fieldErrors.consentAccepted)}
              />
              <div className="space-y-1 text-sm leading-relaxed text-ink-secondary">
                <Label htmlFor="intake-consent" className="cursor-pointer font-normal text-ink">
                  {tIntake('consentLabel', { version: consentVersion })}
                </Label>
                <div>
                  <Link
                    href="/privacy"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {tIntake('consentLink')}
                  </Link>
                </div>
              </div>
            </div>
            {fieldErrors.consentAccepted && (
              <p role="alert" className="text-xs font-medium text-danger-fg">
                {fieldErrors.consentAccepted}
              </p>
            )}
          </div>

          <TurnstileField
            siteKey={turnstileSiteKey}
            locale={locale}
            nonce={nonce}
            devBypass={devBypassTurnstile}
            onToken={setTurnstileToken}
            error={fieldErrors.turnstileToken}
          />
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg p-3.5 text-sm text-danger-fg"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-hairline pt-6 sm:flex-row sm:justify-between">
        {stepIndex > 0 ? (
          <Button type="button" variant="secondary" onClick={handlePrev}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {tIntake('prevStep')}
          </Button>
        ) : (
          <div />
        )}

        {stepIndex < totalSteps - 1 ? (
          <Button type="button" onClick={handleNext}>
            {tIntake('nextStep')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button type="submit" disabled={submitting} size="lg">
            {submitting ? tIntake('submitting') : tIntake('submit')}
          </Button>
        )}
      </div>
    </form>
  );
}
