import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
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
  const heroVideoSrc =
    resolveVerifiedPublicAsset('/media/dr-parviz/hero-bg.mp4') ?? '/media/dr-parviz/hero-bg.mp4';
  const heroPosterSrc =
    resolveVerifiedPublicAsset('/images/dr-parviz/hero-bg-poster.jpg') ??
    '/images/dr-parviz/hero-bg-poster.jpg';

  return (
    <section
      data-testid="hero-section"
      className="relative isolate flex min-h-[calc(100svh-4rem)] w-full flex-col justify-between overflow-hidden bg-cinema text-on-anchor"
    >
      {/* Foreground Split Composition (z-10) — keeps Doctor Portrait as first <img> in <main> */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-5 xl:py-6">
        {/* Left Column — Ultra-minimal: H1 + single crisp sentence + single primary CTA */}
        <EditorialReveal
          direction="fromBottom"
          immediate
          duration={0.55}
          distance={12}
          className="space-y-5 lg:col-span-7 xl:space-y-6"
        >
          <h1 className="font-serif text-[clamp(2.35rem,3.9vw,3.75rem)] font-medium leading-[1.06] tracking-[-0.025em] text-on-anchor">
            {doctorName}
          </h1>

          <p className="max-w-[44ch] text-base leading-relaxed text-on-anchor/90 sm:text-lg">
            {t('valueLine')}
          </p>

          <div className="pt-1">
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
          </div>
        </EditorialReveal>

        {/* Right Column — Sleek studio portrait focal point */}
        <div className="lg:col-span-5">
          <HeroVisualStage
            portraitSrc={portraitSrc}
            doctorName={doctorName}
            doctorTitle={roleLine}
          />
        </div>
      </div>

      {/* Bottom 4 Floating Frosted Glass Metric Cards — visible above the fold at 1280x680 & 1440x900 */}
      <MetricsStrip locale={locale} experienceYears={config.doctor.experienceYears} embedded />

      {/* Full-Bleed Ambient Clinic Video Background + Refined Deep Petrol Scrim (z-0) */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <video
          data-testid="hero-bg-video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={heroPosterSrc}
          aria-hidden="true"
          className="h-full w-full object-cover object-center motion-reduce:hidden"
        >
          <source src={heroVideoSrc} type="video/mp4" />
        </video>
        <Image
          src="/images/showcase/hero-backdrop.jpg"
          alt={t('backdropAlt')}
          fill
          priority
          loading="eager"
          sizes="100vw"
          className="hidden h-full w-full object-cover object-center motion-reduce:block"
        />
        <div className="hero-editorial-scrim absolute inset-0" aria-hidden="true" />
      </div>
    </section>
  );
}
