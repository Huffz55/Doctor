import Image from 'next/image';
import { ArrowRight, ScanLine } from 'lucide-react';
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
  const roleLine = t('roleLine');
  const subtitle = resolveLocalized(config.doctor.subtitle, locale);

  return (
    <section className="relative isolate flex min-h-[calc(100svh-4rem)] w-full flex-col justify-between overflow-hidden bg-cinema text-on-anchor">
      {/* Foreground Editorial Split Composition (z-10) — keeps Doctor Portrait as first <img> in <main> */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-5 xl:py-6">
        {/* Left Column — Strict 4-element discipline on atmospheric clinic backdrop */}
        <EditorialReveal
          direction="fromBottom"
          immediate
          duration={0.55}
          distance={12}
          className="space-y-5 lg:col-span-7 xl:space-y-6"
        >
          {/* 1. Whisper-thin antique-gold eyebrow */}
          <div className="flex items-center gap-3 text-xs font-medium tracking-[0.1em] text-accent-warm-border uppercase">
            <span className="h-px w-8 bg-accent-warm" aria-hidden="true" />
            <span>{t('eyebrow')}</span>
          </div>

          {/* 2. Crisp display serif H1 + single refined specialty line */}
          <div className="space-y-2.5">
            <h1 className="font-serif text-[clamp(2.2rem,3.6vw,3.45rem)] font-medium leading-[1.06] tracking-[-0.025em] text-on-anchor">
              {doctorName}
            </h1>
            <p className="text-[15px] font-medium tracking-[0.01em] text-accent-warm-border sm:text-base lg:text-[17px]">
              {roleLine}
            </p>
          </div>

          {/* 3. One concise, confident 2-line clinical statement */}
          <p className="max-w-[48ch] text-sm leading-relaxed text-on-anchor/90 sm:text-[15px] lg:text-base">
            {subtitle}
          </p>

          {/* 4. Two refined CTAs */}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <Button
              asChild
              size="lg"
              variant="inverse"
              className="group w-full border border-accent-warm-border/75 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] transition-[transform,background-color,border-color,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm hover:bg-accent-warm-subtle active:translate-y-0 sm:w-auto"
            >
              <Link href="/book">
                {t('primaryCta')}
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>

            <Button
              asChild
              variant="inverse-outline"
              size="lg"
              className="group w-full border-on-anchor/40 bg-cinema/35 text-on-anchor backdrop-blur-sm transition-[transform,background-color,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm/80 hover:bg-cinema/55 active:translate-y-0 sm:w-auto"
            >
              <a href="#ai-showcase">
                <ScanLine
                  className="h-4 w-4 text-accent-warm transition-transform duration-300 ease-out group-hover:scale-105"
                  aria-hidden="true"
                />
                {t('secondaryCta')}
              </a>
            </Button>
          </div>
        </EditorialReveal>

        {/* Right Column — Single sleek studio portrait focal point */}
        <div className="lg:col-span-5">
          <HeroVisualStage
            portraitSrc={portraitSrc}
            doctorName={doctorName}
            doctorTitle={roleLine}
          />
        </div>
      </div>

      {/* Bottom 4-Metric Hairline Strip — fully visible above the fold at 1280x680 & 1440x900 */}
      <MetricsStrip locale={locale} experienceYears={config.doctor.experienceYears} embedded />

      {/* Full-Bleed Architectural Clinic Suite Background Photograph + Balanced Petrol Scrim (z-0) */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <Image
          src="/images/showcase/hero-backdrop.jpg"
          alt={t('backdropAlt')}
          fill
          priority
          loading="eager"
          fetchPriority="high"
          sizes="100vw"
          className="h-full w-full object-cover object-center"
        />
        <div className="hero-editorial-scrim absolute inset-0" aria-hidden="true" />
      </div>
    </section>
  );
}
