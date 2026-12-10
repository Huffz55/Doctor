import { ArrowRight, Calendar, Check, MapPin, ScanLine } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { SiteConfig } from '@/modules/site-config';
import { HeroVisualStage } from './hero-visual-stage';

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

  const checklist = [t('checklist1'), t('checklist2'), t('checklist3'), t('checklist4')];

  return (
    <section className="hero-editorial-backdrop relative overflow-x-clip py-6 lg:flex lg:flex-1 lg:items-center lg:py-7 xl:py-[clamp(1.5rem,3.5vh,2.75rem)]">
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        <EditorialReveal
          direction="fromLeft"
          immediate
          duration={0.7}
          distance={24}
          className="space-y-5 lg:col-span-6"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.06em] text-accent-warm-ink">
              <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
              <span>
                {clinicName} · {city}
              </span>
            </div>

            <h1 className="type-h1 lg:text-[clamp(2.25rem,3.6vw,3.35rem)] lg:leading-[1.08]">
              {doctorName}
            </h1>
            <p className="text-base font-medium text-primary sm:text-lg">{doctorTitle}</p>
            <p className="max-w-[54ch] text-[15px] leading-relaxed text-ink-secondary sm:text-base">
              {subtitle}
            </p>
          </div>

          <ul className="grid grid-cols-1 gap-x-6 gap-y-2 pt-0.5 text-sm font-medium text-ink sm:grid-cols-2">
            {checklist.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-warm-subtle text-accent-warm-ink">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/book">
                {t('primaryCta')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              size="lg"
              className="w-full border-accent-warm-border bg-canvas hover:border-accent-warm hover:bg-accent-warm-subtle sm:w-auto"
            >
              <a href="#ai-showcase">
                <ScanLine className="h-4 w-4 text-accent-warm-ink" aria-hidden="true" />
                {t('secondaryCta')}
              </a>
            </Button>
          </div>

          <dl className="grid gap-3 border-t border-accent-warm-border/70 pt-4 text-xs sm:grid-cols-2 sm:text-sm">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm-ink" aria-hidden="true" />
              <div>
                <dt className="font-medium text-ink">{clinicName}</dt>
                <dd className="text-ink-secondary tabular-nums">
                  {t('factHours', { hours: config.primaryClinic.weekdayHours })}
                </dd>
              </div>
            </div>
            {config.features.enableRegionalSchedule && (
              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm-ink"
                  aria-hidden="true"
                />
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
        </EditorialReveal>

        <div className="lg:col-span-6">
          <HeroVisualStage
            portraitSrc={portraitSrc}
            doctorName={doctorName}
            doctorTitle={doctorTitle}
            weekdayHours={config.primaryClinic.weekdayHours}
            hoursBadge={t('hoursBadge')}
            stampText={t('stampText')}
            dermoscopyCardAlt={t('dermoscopyCardAlt')}
            clinicCardAlt={t('clinicCardAlt')}
          />
        </div>
      </div>
    </section>
  );
}
