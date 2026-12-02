import Image from 'next/image';
import { ArrowRight, Calendar, Clock, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { SiteConfig } from '@/modules/site-config';

interface HeroSectionProps {
  locale: Locale;
  config: SiteConfig;
  portraitSrc: string | null;
}

export async function HeroSection({ locale, config, portraitSrc }: HeroSectionProps) {
  const t = await getTranslations({ locale, namespace: 'hero' });
  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const subtitle = resolveLocalized(config.doctor.subtitle, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);

  return (
    <section className="bg-canvas py-8 lg:flex lg:min-h-[calc(100svh-4rem-7rem)] lg:items-center lg:py-6">
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <div className="clinical-hero-enter space-y-5 lg:col-span-7">
          <div className="space-y-3">
            <p className="type-eyebrow text-primary">{t('eyebrow')}</p>
            <h1 className="type-h1 lg:text-[clamp(2rem,3.4vw,3rem)]">{doctorName}</h1>
            <p className="text-lg font-medium text-primary">{doctorTitle}</p>
            <p className="max-w-[58ch] text-base leading-relaxed text-ink-secondary">{subtitle}</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/book">
                {t('primaryCta')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
              <a href="#first-visit">{t('secondaryCta')}</a>
            </Button>
          </div>

          <dl className="grid gap-4 border-t border-hairline pt-5 text-sm sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <dt className="font-medium text-ink">{clinicName}</dt>
                <dd className="text-ink-secondary">{city}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <dt className="font-medium text-ink tabular-nums">
                  {t('factHours', { hours: config.primaryClinic.weekdayHours })}
                </dt>
                <dd className="text-ink-secondary">
                  {t('factExperience', { years: config.doctor.experienceYears })}
                </dd>
              </div>
            </div>
            {config.features.enableRegionalSchedule && (
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-ink">{t('factRegional')}</dt>
                  <dd className="text-ink-secondary">
                    {resolveLocalized(config.regionalSummary.saturdayCities, locale)} ·{' '}
                    {resolveLocalized(config.regionalSummary.sundayCities, locale)}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </div>

        <div className="pr-3 pb-3 lg:col-span-5 lg:pr-0 lg:pb-0">
          <div className="relative mx-auto w-full max-w-[348px] lg:ml-auto lg:mr-3 lg:w-[calc((100svh-17rem)*0.8)] lg:min-w-[280px] lg:max-w-[440px]">
            <div
              className="absolute inset-0 translate-x-3 translate-y-3 rounded-[var(--radius-lg)] bg-surface-backdrop"
              aria-hidden="true"
            />
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-backdrop">
              {portraitSrc ? (
                <Image
                  src={portraitSrc}
                  alt={`${doctorName} — ${doctorTitle}`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 360px, 440px"
                  className="object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-8 text-center">
                  <span className="font-serif text-2xl text-ink-muted">{doctorName}</span>
                </div>
              )}
              <div className="absolute bottom-3 left-3 flex items-center gap-2.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 py-2">
                <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="leading-tight">
                  <p className="text-[11px] font-medium text-ink-muted">{t('hoursBadge')}</p>
                  <p className="font-mono text-[13px] font-medium text-ink tabular-nums">
                    {config.primaryClinic.weekdayHours}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
