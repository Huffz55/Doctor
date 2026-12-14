'use client';

import {
  ArrowRight,
  CalendarPlus,
  Camera,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import { buildGoogleCalendarTemplateUrl } from '@/modules/calendar/google-calendar-url';
import type { AppointmentCreatedDTO } from '@/modules/scheduling';

interface PostBookingConfirmationProps {
  created: AppointmentCreatedDTO;
  enablePhotoIntake?: boolean;
  aiAttachedSubmitted?: boolean;
  onStartQuickPhoto: () => void;
  onStartOptionalIntake: () => void;
}

export function PostBookingConfirmation({
  created,
  enablePhotoIntake = true,
  aiAttachedSubmitted = false,
  onStartQuickPhoto,
  onStartOptionalIntake,
}: PostBookingConfirmationProps) {
  const t = useTranslations('booking');
  const locale = useLocale() as Locale;

  const googleCalendarUrl = buildGoogleCalendarTemplateUrl({
    referenceCode: created.referenceCode,
    preferredDate: created.summary.preferredDate,
    preferredTimeWindow: created.summary.preferredTimeWindow,
    consultationType: created.summary.consultationType,
    locationName: created.summary.locationName,
    city: created.summary.city,
    locale,
  });

  const intakeHref = `/intake?ref=${encodeURIComponent(created.referenceCode)}`;

  return (
    <div
      data-testid="booking-confirmation-card"
      className="space-y-6 rounded-2xl border border-hairline bg-surface-elevated p-5 shadow-[0_18px_46px_-28px_rgba(9,34,53,0.16)] md:p-7"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success-bg text-success-fg">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2 className="type-h2">{t('confirmedTitle')}</h2>
        </div>

        <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
          {t('confirmedBody')}
        </p>

        <dl className="grid grid-cols-1 gap-4 rounded-xl border border-hairline bg-canvas p-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-ink-muted">{t('referenceCodeLabel')}</dt>
            <dd
              data-testid="appointment-reference-code"
              className="mt-1 font-mono text-lg font-semibold text-primary tabular-nums"
            >
              {created.referenceCode}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">{t('location')}</dt>
            <dd className="mt-1 text-sm font-medium text-ink">
              {created.summary.locationName} · {created.summary.city}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">{t('preferredDate')}</dt>
            <dd className="mt-1 space-y-0.5">
              <span className="block text-sm font-medium text-ink tabular-nums">
                {formatHumanDate(created.summary.preferredDate, locale, { includeYear: true })}
              </span>
              <span className="block text-xs text-ink-secondary tabular-nums">
                {t(`windows.${created.summary.preferredTimeWindow}`)}
              </span>
            </dd>
          </div>
        </dl>

        {aiAttachedSubmitted && (
          <div
            data-testid="booking-ai-attached-banner"
            className="flex items-center gap-2.5 rounded-xl border border-success-fg/25 bg-success-bg px-4 py-3 text-sm font-medium text-success-fg"
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('aiAttachedConfirmed')}</span>
          </div>
        )}

        {/* Primary 1-Click Actions: Add to Google Calendar + Status Check */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button asChild variant="primary" size="default">
            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="add-to-google-calendar-link"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>{t('addToGoogleCalendar')}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </Button>

          <Button asChild variant="secondary" size="default">
            <Link href={`/status?ref=${encodeURIComponent(created.referenceCode)}`}>
              {t('checkStatusLink')}
            </Link>
          </Button>
        </div>
      </div>

      {/* Post-Booking Guide with Explicitly Clickable "Anamnez anketi" */}
      <div className="space-y-4 border-t border-hairline pt-5">
        <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
          {t('postBookingGuidePrefix')}
          <Link
            href={intakeHref}
            data-testid="confirmation-anamnez-link"
            className="inline-flex items-center gap-1 font-semibold text-primary underline decoration-accent-warm decoration-2 underline-offset-4 transition-colors hover:text-primary-hover"
          >
            {t('anamnezLinkText')}
          </Link>
          {t('postBookingGuideSuffix')}
        </p>

        {!aiAttachedSubmitted && (
          <div
            className={
              enablePhotoIntake ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'grid grid-cols-1 gap-3'
            }
          >
            {enablePhotoIntake && (
              <button
                type="button"
                aria-label={t('startQuickPhoto')}
                aria-describedby="quick-photo-mode-hint"
                onClick={onStartQuickPhoto}
                className="flex min-h-[68px] cursor-pointer flex-col justify-between gap-2 rounded-xl border border-primary bg-primary p-4 text-left text-on-primary transition-colors hover:bg-primary-hover"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t('startQuickPhoto')}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </div>
                <span id="quick-photo-mode-hint" className="text-xs text-on-anchor-muted">
                  {t('startQuickPhotoHint')}
                </span>
              </button>
            )}

            <button
              type="button"
              aria-label={t('startOptionalIntake')}
              aria-describedby="full-intake-mode-hint"
              onClick={onStartOptionalIntake}
              className="flex min-h-[68px] cursor-pointer flex-col justify-between gap-2 rounded-xl border border-border-strong bg-canvas p-4 text-left text-ink transition-colors hover:border-primary hover:bg-primary-subtle"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                  <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t('startOptionalIntake')}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </div>
              <span id="full-intake-mode-hint" className="text-xs text-ink-secondary">
                {t('startOptionalIntakeHint')}
              </span>
            </button>
          </div>
        )}

        <div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/">{t('skipOptionalIntake')}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
