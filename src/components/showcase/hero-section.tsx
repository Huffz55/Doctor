import Image from 'next/image';
import { ArrowRight, Calendar, Check, MapPin, ScanLine } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { SiteConfig } from '@/modules/site-config';
import { HeroVisualStage } from './hero-visual-stage';
import { MetricsStrip } from './metrics-strip';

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

  const checklist = [t('checklist1'), t('checklist2'), t('checklist3'), t('checklist4')];
  const doctorStats = t('doctorCardStats', { years: config.doctor.experienceYears });

  return (
    <section className="relative isolate flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-cinema pt-14 text-on-anchor lg:pt-16">
      {/* Foreground Editorial Composition (z-10) — keeps Dr. Parviz portrait as first <img> in <main> */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-6 px-4 py-5 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-4 xl:py-6">
        {/* Left Editorial Column */}
        <EditorialReveal
          direction="fromLeft"
          immediate
          duration={0.75}
          distance={24}
          className="space-y-3.5 lg:col-span-7 xl:space-y-4"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-3 text-xs font-medium tracking-[0.09em] text-accent-warm-border uppercase">
              <span className="h-px w-8 bg-accent-warm" aria-hidden="true" />
              <span>{t('eyebrow')}</span>
            </div>

            <h1 className="font-serif text-[clamp(2rem,3.2vw,3.3rem)] font-medium leading-[1.08] tracking-[-0.025em] text-on-anchor">
              {doctorName}
            </h1>

            <p className="text-[15px] font-medium text-accent-warm-border sm:text-base lg:text-[17px]">
              {doctorTitle}
            </p>

            <p className="max-w-[54ch] text-sm leading-relaxed text-on-anchor/88 sm:text-[15px]">
              {subtitle}
            </p>
          </div>

          <ul className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm font-medium text-on-anchor/95 sm:grid-cols-2">
            {checklist.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-accent-warm/45 bg-accent-warm/18 text-accent-warm-border">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-3 pt-0.5 sm:flex-row sm:items-center">
            <Button
              asChild
              size="lg"
              variant="inverse"
              className="w-full border border-accent-warm-border/70 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.5)] hover:bg-accent-warm-subtle sm:w-auto"
            >
              <Link href="/book">
                {t('primaryCta')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>

            <Button
              asChild
              variant="inverse-outline"
              size="lg"
              className="w-full border-on-anchor/35 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:border-accent-warm/75 hover:bg-on-anchor/18 sm:w-auto"
            >
              <a href="#ai-showcase">
                <ScanLine className="h-4 w-4 text-accent-warm" aria-hidden="true" />
                {t('secondaryCta')}
              </a>
            </Button>
          </div>

          <dl className="grid gap-3 border-t border-on-anchor/18 pt-3.5 text-xs sm:grid-cols-2 sm:text-sm">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
              <div>
                <dt className="font-medium text-on-anchor">{clinicName}</dt>
                <dd className="text-on-anchor-muted tabular-nums">
                  {t('factHours', { hours: config.primaryClinic.weekdayHours })}
                </dd>
              </div>
            </div>
            {config.features.enableRegionalSchedule && (
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-on-anchor">{t('factRegional')}</dt>
                  <dd className="text-on-anchor-muted">
                    {resolveLocalized(config.regionalSummary.saturdayCities, locale)} ·{' '}
                    {resolveLocalized(config.regionalSummary.sundayCities, locale)}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </EditorialReveal>

        {/* Right Floating Doctor Presence Card */}
        <div className="lg:col-span-5">
          <HeroVisualStage
            portraitSrc={portraitSrc}
            doctorName={doctorName}
            doctorTitle={doctorTitle}
            doctorStats={doctorStats}
            weekdayHours={config.primaryClinic.weekdayHours}
            hoursBadge={t('hoursBadge')}
            stampText={t('stampText')}
          />
        </div>
      </div>

      {/* Integrated Dark-Glass Authority Metrics Footer Bar — visible above the fold */}
      <MetricsStrip locale={locale} experienceYears={config.doctor.experienceYears} embedded />

      {/* Full-Bleed Edge-to-Edge Luxury Dermatology Suite Photograph + Directional Petrol Scrim (z-0) */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <Image
          src="/images/showcase/hero-backdrop.jpg"
          alt={t('backdropAlt')}
          fill
          priority
          sizes="100vw"
          className="hero-ken-burns object-cover object-center"
        />
        <div className="hero-cinema-scrim absolute inset-0" aria-hidden="true" />
      </div>
    </section>
  );
}
