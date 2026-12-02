import { Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { SiteConfig } from '@/modules/site-config';

export async function BookingReassurancePanel({
  locale,
  config,
}: {
  locale: Locale;
  config: SiteConfig;
}) {
  const t = await getTranslations({ locale, namespace: 'booking.reassurance' });
  const clinic = config.primaryClinic;
  const clinicName = resolveLocalized(clinic.name, locale);
  const address = [
    resolveLocalized(clinic.addressLine, locale),
    resolveLocalized(clinic.city, locale),
    clinic.postalCode,
  ]
    .filter(Boolean)
    .join(', ');

  const steps = [t('step1'), t('step2'), t('step3')];

  return (
    <aside
      aria-labelledby="booking-panel-title"
      className="space-y-6 rounded-[var(--radius-lg)] bg-surface-subtle p-6 lg:sticky lg:top-24 lg:p-7"
    >
      <div className="space-y-4">
        <h2 id="booking-panel-title" className="type-eyebrow text-primary">
          {t('panelTitle')}
        </h2>
        <ul className="space-y-3.5 text-sm text-ink-secondary">
          <li className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink">{clinicName}</p>
              <p className="leading-relaxed">{address}</p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-0.5 tabular-nums">
              <p>{t('bakuHours', { hours: clinic.weekdayHours })}</p>
              {config.features.enableRegionalSchedule && (
                <p>
                  {t('regionalHours', {
                    saturday: resolveLocalized(config.regionalSummary.saturdayCities, locale),
                    sunday: resolveLocalized(config.regionalSummary.sundayCities, locale),
                  })}
                </p>
              )}
            </div>
          </li>
        </ul>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <Button asChild variant="secondary">
            <a href={clinic.phoneHref}>
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">{t('call')}</span>
            </a>
          </Button>
          <Button asChild variant="secondary">
            <a
              href={`https://wa.me/${clinic.whatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t('whatsapp')}
            </a>
          </Button>
        </div>
      </div>

      <div className="space-y-4 border-t border-border-strong/60 pt-5">
        <h3 className="text-base font-semibold text-ink">{t('nextTitle')}</h3>
        <ol className="space-y-3.5">
          {steps.map((step, index) => (
            <li key={index} className="flex items-start gap-3 text-sm leading-relaxed">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-canvas font-mono text-xs font-medium text-primary tabular-nums">
                {index + 1}
              </span>
              <span className="text-ink-secondary">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
