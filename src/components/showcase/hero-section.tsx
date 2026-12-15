import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { SiteConfig } from '@/modules/site-config';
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
  const avatarSrc =
    portraitSrc ??
    resolveVerifiedPublicAsset('/images/dr-parviz/doctor-portrait.jpg') ??
    '/images/dr-parviz/doctor-portrait.jpg';

  return (
    <section
      data-testid="hero-section"
      className="relative isolate flex min-h-[calc(100svh-4rem)] w-full flex-col justify-end overflow-hidden bg-cinema text-on-anchor"
    >
      {/* Balanced 2-Anchor Bottom Composition (z-10) — Circular doctor avatar is first <img> in <main> */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1280px] grid-cols-1 items-end gap-4 px-4 pb-24 pt-10 sm:gap-5 sm:px-6 md:pb-8 md:pt-24 lg:grid-cols-12 lg:items-stretch lg:gap-8 lg:px-8 lg:pb-9 lg:pt-36">
        {/* Bottom-Left Anchor — Tight Sculpted Editorial Frosted-Glass Card */}
        <EditorialReveal
          direction="fromBottom"
          immediate
          duration={0.55}
          distance={12}
          className="flex lg:col-span-6"
        >
          <div className="hero-glass-plinth flex w-full max-w-[560px] flex-col justify-between gap-5 rounded-2xl p-6 sm:gap-6 sm:p-7 lg:p-8">
            {/* Sleek Doctor Signature Row */}
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-primary-active ring-1 ring-accent-warm/75">
                <Image
                  src={avatarSrc}
                  alt={t('portraitAlt')}
                  fill
                  priority
                  loading="eager"
                  fetchPriority="high"
                  sizes="40px"
                  className="object-cover object-top"
                />
              </div>
              <p className="min-w-0 text-[12.5px] font-medium leading-snug tracking-[0.005em] text-on-anchor/90 text-balance sm:text-sm sm:tracking-[0.01em]">
                {t('signatureLine')}
              </p>
            </div>

            {/* Bold Editorial H1 */}
            <h1 className="font-serif text-[clamp(2rem,3.6vw,3.35rem)] font-medium leading-[1.06] tracking-[-0.025em] text-on-anchor text-balance">
              {t('headline')}
            </h1>

            {/* Single Luminous Primary CTA */}
            <div>
              <Button
                asChild
                size="lg"
                variant="inverse"
                className="hero-primary-cta group min-h-[48px] w-full rounded-xl border border-accent-warm-border/85 bg-canvas px-6 text-[15px] font-semibold text-cinema transition-[transform,background-color,border-color,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm hover:bg-accent-warm-subtle active:translate-y-0 sm:w-auto"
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

        {/* Bottom-Right Anchor — Matching Sculptural 2x2 Frosted-Glass Metrics Card */}
        <EditorialReveal
          direction="fromBottom"
          immediate
          duration={0.6}
          distance={14}
          className="flex lg:col-span-5 lg:col-start-8"
        >
          <MetricsStrip locale={locale} experienceYears={config.doctor.experienceYears} embedded />
        </EditorialReveal>
      </div>

      {/* Full-Bleed Ambient Clinic Video Background + Balanced Light Editorial Petrol Scrim (z-0) */}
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
          className="h-full w-full object-cover object-[68%_center] md:object-center motion-reduce:hidden"
        >
          <source src={heroVideoSrc} type="video/mp4" />
        </video>
        <Image
          src="/images/showcase/hero-backdrop.jpg"
          alt={t('backdropAlt')}
          fill
          sizes="100vw"
          className="hidden h-full w-full object-cover object-[68%_center] md:object-center motion-reduce:block"
        />
        <div className="hero-editorial-scrim absolute inset-0" aria-hidden="true" />
      </div>
    </section>
  );
}
