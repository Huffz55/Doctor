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
    <section className="bg-canvas py-12 md:py-20 lg:py-24">
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <div className="clinical-hero-enter space-y-6 lg:col-span-7">
          <div className="space-y-4">
            <h1 className="font-serif text-[2rem] font-medium leading-[1.12] tracking-[-0.02em] text-ink sm:text-[2.5rem] lg:text-[3rem]">
              {doctorName}
            </h1>
            <p className="text-lg font-medium text-primary sm:text-xl">{doctorTitle}</p>
            <p className="max-w-[60ch] text-base leading-relaxed text-ink-secondary sm:text-lg">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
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

          <dl className="grid gap-4 border-t border-hairline pt-6 text-sm sm:grid-cols-3">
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

        <div className="lg:col-span-5">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle">
            {portraitSrc ? (
              <Image
                src={portraitSrc}
                alt={`${doctorName} — ${doctorTitle}`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover object-top"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-8 text-center">
                <span className="font-serif text-2xl text-ink-muted">{doctorName}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
