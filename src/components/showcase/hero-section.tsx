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
    <section className="flex min-h-[calc(100svh-4rem)] w-full flex-col justify-between bg-canvas text-ink">
      {/* Sunlit Architectural Split Hero — calibrated cleanly for 1280x680 & 1440x900 */}
      <div className="mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-5 xl:py-6">
        {/* Left Column — Strict quiet-luxury discipline (max 4 elements) */}
        <EditorialReveal
          direction="fromBottom"
          immediate
          duration={0.55}
          distance={12}
          className="space-y-6 lg:col-span-7 xl:space-y-7"
        >
          {/* 1. Whisper-thin antique-gold eyebrow */}
          <div className="flex items-center gap-3 text-xs font-medium tracking-[0.1em] text-accent-warm-ink uppercase">
            <span className="h-px w-8 bg-accent-warm" aria-hidden="true" />
            <span>{t('eyebrow')}</span>
          </div>

          {/* 2. Crisp display serif H1 + single refined subtitle line */}
          <div className="space-y-2.5">
            <h1 className="font-serif text-[clamp(2.2rem,3.6vw,3.45rem)] font-medium leading-[1.06] tracking-[-0.025em] text-cinema">
              {doctorName}
            </h1>
            <p className="text-[15px] font-medium tracking-[0.01em] text-primary sm:text-base lg:text-[17px]">
              {roleLine}
            </p>
          </div>

          {/* 3. One concise, confident 2-line clinical statement */}
          <p className="max-w-[48ch] text-sm leading-relaxed text-ink-secondary sm:text-[15px] lg:text-base">
            {subtitle}
          </p>

          {/* 4. Two refined CTAs */}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <Button asChild size="lg" variant="primary" className="w-full sm:w-auto">
              <Link href="/book">
                {t('primaryCta')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>

            <Button
              asChild
              variant="secondary"
              size="lg"
              className="w-full border-[var(--border-subtle)] text-cinema hover:border-primary/40 hover:bg-surface-subtle sm:w-auto"
            >
              <a href="#ai-showcase">
                <ScanLine className="h-4 w-4 text-accent-warm-ink" aria-hidden="true" />
                {t('secondaryCta')}
              </a>
            </Button>
          </div>
        </EditorialReveal>

        {/* Right Column — Single commanding real portrait focal point */}
        <div className="lg:col-span-5">
          <HeroVisualStage
            portraitSrc={portraitSrc}
            doctorName={doctorName}
            doctorTitle={roleLine}
          />
        </div>
      </div>

      {/* Single ultra-thin bottom hairline trust strip inside the first fold */}
      <MetricsStrip locale={locale} experienceYears={config.doctor.experienceYears} embedded />
    </section>
  );
}
