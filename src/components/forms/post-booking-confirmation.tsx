'use client';

import { ArrowRight, CheckCircle2, ClipboardList } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { AppointmentCreatedDTO } from '@/modules/scheduling';

interface PostBookingConfirmationProps {
  created: AppointmentCreatedDTO;
  onStartOptionalIntake: () => void;
}

export function PostBookingConfirmation({
  created,
  onStartOptionalIntake,
}: PostBookingConfirmationProps) {
  const t = useTranslations('booking');
  const locale = useLocale() as Locale;

  return (
    <div className="space-y-8 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 md:p-8">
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

        <dl className="grid grid-cols-1 gap-4 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-5 sm:grid-cols-3">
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
              {created.summary.locationName} ({created.summary.city})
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
      </div>

      <div className="space-y-4 border-t border-hairline pt-6">
        <div className="flex items-start gap-3">
          <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-ink">{t('optionalIntakeTitle')}</h3>
            <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
              {t('optionalIntakeBody')}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="button" size="lg" onClick={onStartOptionalIntake}>
            {t('startOptionalIntake')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/">{t('skipOptionalIntake')}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
