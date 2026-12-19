'use client';

import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const OPTICAL_RETICLES = [
  {
    id: '01',
    code: 'N°01',
    posClass: 'ai-scan-reticle-pos-1',
    syncClass: 'ai-scan-reticle-sync-1',
  },
  {
    id: '02',
    code: 'N°02',
    posClass: 'ai-scan-reticle-pos-2',
    syncClass: 'ai-scan-reticle-sync-2',
  },
  {
    id: '03',
    code: 'N°03',
    posClass: 'ai-scan-reticle-pos-3',
    syncClass: 'ai-scan-reticle-sync-3',
  },
] as const;

const BIOMARKERS = [
  { key: 'vitamin-d', name: 'Vitamin D', value: '14.2 ng/mL', norm: '30+' },
  { key: 'ferritin', name: 'Ferritin', value: '11.8 ng/mL', norm: '40+' },
] as const;

export function AiScanShowcase() {
  const t = useTranslations('aiShowcase');

  const abcdeItems = [
    { code: 'A', label: t('reportAbcdeA'), ok: true },
    { code: 'B', label: t('reportAbcdeB'), ok: true },
    { code: 'C', label: t('reportAbcdeC'), ok: false },
    { code: 'D', label: t('reportAbcdeD'), ok: true },
    { code: 'E', label: t('reportAbcdeE'), ok: false },
  ];

  return (
    <div className="space-y-8 text-on-anchor lg:space-y-10" data-testid="ai-showcase-stage">
      {/* Crisp Section Heading — Zero Subtitle */}
      <div className="max-w-2xl">
        <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
          {t('title')}
        </h2>
      </div>

      {/* Instant 2-Column Visual Split Showcase */}
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: Clean Clinical Skin Photo with Subtle Optical Scan & Quiet Reticles */}
        <div className="lg:col-span-5">
          <div className="group relative mx-auto aspect-[4/5] w-full max-w-[380px] overflow-hidden rounded-2xl border border-on-anchor/20 bg-cinema shadow-[0_24px_56px_-24px_rgba(0,0,0,0.6)] lg:max-w-none">
            <Image
              src="/images/showcase/skin-scan-portrait.jpg"
              alt={t('step2ImageAlt')}
              fill
              loading="eager"
              sizes="(max-width: 1024px) 380px, 460px"
              className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />

            {/* Continuous Top-to-Bottom Clinical Optical Scan Beam */}
            <div
              aria-hidden="true"
              data-testid="ai-scan-optical-beam"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="ai-optical-beam-rig absolute inset-0">
                <div className="ai-optical-beam-trail absolute inset-x-0 bottom-full" />
                <div className="ai-optical-beam-core absolute inset-x-0 top-0" />
              </div>
            </div>

            {/* Quiet Synchronized Skin Index Reticles (N°01, N°02, N°03) */}
            {OPTICAL_RETICLES.map((marker) => (
              <div
                key={marker.id}
                aria-hidden="true"
                data-testid={`ai-scan-reticle-${marker.id}`}
                className={cn(
                  'pointer-events-none absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center',
                  marker.posClass
                )}
              >
                <span
                  className={cn(
                    'ai-scan-reticle-node relative flex items-center justify-center',
                    marker.syncClass
                  )}
                >
                  <span
                    className={cn(
                      'ai-scan-reticle-halo pointer-events-none absolute h-5 w-5 rounded-[5px] border',
                      marker.syncClass
                    )}
                  />
                  <span className="ai-scan-reticle-ring relative flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border">
                    <span className="h-[2.5px] w-[2.5px] rounded-full bg-on-anchor/90" />
                    <span className="absolute -top-[3px] left-1/2 h-[3px] w-px -translate-x-1/2 bg-on-anchor/65" />
                    <span className="absolute -bottom-[3px] left-1/2 h-[3px] w-px -translate-x-1/2 bg-on-anchor/65" />
                    <span className="absolute top-1/2 -left-[3px] h-px w-[3px] -translate-y-1/2 bg-on-anchor/65" />
                    <span className="absolute top-1/2 -right-[3px] h-px w-[3px] -translate-y-1/2 bg-on-anchor/65" />
                  </span>
                  <span className="ai-scan-reticle-label pointer-events-none absolute left-[24px] whitespace-nowrap font-mono text-[10px] font-medium leading-none tracking-[0.04em] tabular-nums">
                    {marker.code}
                  </span>
                </span>
              </div>
            ))}

            {/* Subtle Champagne Corner Scan Focus Frame */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-5 top-5 h-7 w-7 border-l-2 border-t-2 border-accent-warm/90"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-5 top-5 h-7 w-7 border-r-2 border-t-2 border-accent-warm/90"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-5 left-5 h-7 w-7 border-b-2 border-l-2 border-accent-warm/90"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-5 right-5 h-7 w-7 border-b-2 border-r-2 border-accent-warm/90"
            />
          </div>
        </div>

        {/* Right Column: Ultra-Minimal Frosted-Glass Clinical Pre-Assessment Card */}
        <div className="lg:col-span-7">
          <div className="space-y-6 rounded-2xl border border-on-anchor/20 bg-on-anchor/10 p-6 text-on-anchor shadow-[0_24px_60px_-24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:p-8">
            <div className="space-y-2.5">
              <h3 className="font-serif text-xl font-medium text-on-anchor sm:text-2xl">
                {t('reportHeading')}
              </h3>
              <p
                data-testid="ai-report-summary"
                className="text-sm leading-relaxed text-on-anchor/88 sm:text-[15px]"
              >
                {t('reportVisualValue')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 border-t border-on-anchor/15 pt-6 sm:grid-cols-2 sm:gap-8">
              {/* Left Column: Concise ABCDE Visual Check Strip */}
              <div data-testid="ai-report-abcde" className="space-y-3">
                <p className="font-mono text-[11px] font-medium tracking-wider text-on-anchor/75 uppercase">
                  ABCDE
                </p>
                <div className="flex items-center justify-between gap-2">
                  {abcdeItems.map((item) => (
                    <div
                      key={item.code}
                      title={item.label}
                      className="flex flex-1 flex-col items-center gap-1.5 rounded-lg border border-on-anchor/12 bg-on-anchor/5 py-2.5 text-center"
                    >
                      <span className="font-mono text-xs font-semibold text-on-anchor">
                        {item.code}
                      </span>
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          item.ok ? 'bg-success-bg' : 'bg-accent-warm'
                        )}
                        aria-hidden="true"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Concise Uploaded Lab Markers */}
              <div data-testid="ai-report-labs" className="space-y-3">
                <p className="font-mono text-[11px] font-medium tracking-wider text-on-anchor/75 uppercase">
                  {t('reportUploadedLabsLabel')}
                </p>
                <div className="space-y-3">
                  {BIOMARKERS.map((bio) => (
                    <div key={bio.key} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-on-anchor">{bio.name}</span>
                        <span className="font-mono text-[11px] text-accent-warm-border tabular-nums">
                          {bio.value} <span className="text-on-anchor/70">/ {bio.norm}</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-on-anchor/15">
                        <div
                          data-biomarker={bio.key}
                          className="ai-biomarker-bar h-full rounded-full bg-accent-warm"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-on-anchor/15 pt-6">
              <Button
                asChild
                variant="inverse"
                size="lg"
                className="group w-full border border-accent-warm-border/75 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] transition-[transform,background-color,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm hover:bg-accent-warm-subtle active:translate-y-0 sm:w-auto"
              >
                <Link href="/book">
                  {t('ctaButton')}
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
