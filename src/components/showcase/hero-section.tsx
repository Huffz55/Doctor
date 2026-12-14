import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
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
      <div className="relative z-10 mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-7 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-4 xl:py-6">
        {/* Left Stage — Smoked Frosted-Glass Architectural Editorial Plinth */}
        <EditorialReveal
          direction="fromBottom"
          immediate
          duration={0.55}
          distance={12}
          className="lg:col-span-7"
        >
          <div className="hero-glass-plinth max-w-[600px] space-y-6 rounded-2xl p-6 sm:p-8 lg:p-9 xl:space-y-7 xl:p-10">
            <span className="block h-[2px] w-12 bg-accent-warm/90" aria-hidden="true" />

            <h1 className="font-serif text-[clamp(2.35rem,4.3vw,4rem)] font-medium leading-[1.04] tracking-[-0.025em] text-on-anchor text-balance">
              {t('headline')}
            </h1>

            <div className="pt-1">
              <Button
                asChild
                size="lg"
                variant="inverse"
                className="hero-primary-cta group min-h-[52px] w-full rounded-xl border border-accent-warm-border/85 bg-canvas px-7 text-[15px] font-semibold text-cinema transition-[transform,background-color,border-color,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm hover:bg-accent-warm-subtle active:translate-y-0 sm:w-auto"
              >
                <Link href="/book">
                  {t('primaryCta')}
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
            </div>
          </div>
        </EditorialReveal>

        {/* Right Stage — Architectural Luxury Portrait Focal Piece */}
        <div className="lg:col-span-5">
          <HeroVisualStage portraitSrc={portraitSrc} portraitAlt={t('portraitAlt')} />
        </div>
      </div>

      {/* Bottom 4 Floating Frosted Glass Metric Cards — fits above the fold at 1280x680 & 1440x900 */}
      <MetricsStrip locale={locale} experienceYears={config.doctor.experienceYears} embedded />

      {/* Full-Bleed Ambient Clinic Video Background + Deep Cinematic Petrol Scrim (z-0) */}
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
