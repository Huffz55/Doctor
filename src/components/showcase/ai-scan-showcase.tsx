'use client';

import Image from 'next/image';
import { Activity, ArrowRight, ScanLine, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function AiScanShowcase() {
  const t = useTranslations('aiShowcase');

  const abcdeItems = [
    { code: 'A', label: t('reportAbcdeA'), ok: true },
    { code: 'B', label: t('reportAbcdeB'), ok: true },
    { code: 'C', label: t('reportAbcdeC'), ok: false },
    { code: 'D', label: t('reportAbcdeD'), ok: true },
    { code: 'E', label: t('reportAbcdeE'), ok: false },
  ];

  const biomarkers = [
    { name: 'Vitamin D', value: '14.2 ng/mL', norm: '30+', percent: 38 },
    { name: 'Ferritin', value: '11.8 ng/mL', norm: '40+', percent: 29 },
  ];

  return (
    <div className="space-y-8 text-on-anchor lg:space-y-10" data-testid="ai-showcase-stage">
      {/* Minimal Section Heading */}
      <div className="max-w-2xl space-y-2.5">
        <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
          {t('title')}
        </h2>
        <p className="text-base leading-relaxed text-on-anchor-muted">{t('subtitle')}</p>
      </div>

      {/* Instant 2-Column Visual Split Showcase */}
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
        {/* Left Column: Clean Clinical Skin Photo with Subtle Scan Focus Frame */}
        <div className="lg:col-span-5">
          <div className="group relative mx-auto aspect-[4/5] w-full max-w-[380px] overflow-hidden rounded-2xl border border-white/20 bg-cinema shadow-[0_24px_56px_-24px_rgba(0,0,0,0.6)] lg:max-w-none">
            <Image
              src="/images/showcase/skin-scan-portrait.jpg"
              alt={t('step2ImageAlt')}
              fill
              loading="eager"
              sizes="(max-width: 1024px) 380px, 460px"
              className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />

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
              className="pointer-events-none absolute bottom-16 left-5 h-7 w-7 border-b-2 border-l-2 border-accent-warm/90"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-16 right-5 h-7 w-7 border-b-2 border-r-2 border-accent-warm/90"
            />

            {/* Minimal Bottom Status Strip */}
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-xl border border-white/20 bg-cinema/80 px-3.5 py-2.5 text-xs text-on-anchor backdrop-blur-md">
              <span className="flex items-center gap-2 font-medium">
                <ScanLine className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
                <span>{t('step2ScanStatus')}</span>
              </span>
              <span className="font-mono text-[11px] text-accent-warm-border tabular-nums">
                ABCDE
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Instant Visual AI Analysis Card */}
        <div className="lg:col-span-7">
          <div className="space-y-6 rounded-2xl border border-white/20 bg-white/10 p-5 text-on-anchor shadow-[0_24px_60px_-24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:p-7">
            {/* Report Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
              <div className="flex items-center gap-2.5">
                <h3 className="font-serif text-xl font-medium text-on-anchor sm:text-2xl">
                  {t('reportHeading')}
                </h3>
                <span className="rounded border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[11px] text-accent-warm-border tabular-nums">
                  {t('reportCode')}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-accent-warm/50 bg-accent-warm/15 px-3 py-1.5 text-xs font-medium text-accent-warm-border">
                <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('reportPriorityValue')}</span>
              </div>
            </div>

            {/* Concise Visual Finding */}
            <p className="text-sm leading-relaxed text-on-anchor/90 sm:text-base">
              {t('reportVisualValue')}
            </p>

            {/* 5-Tile ABCDE Indicators + Vitamin D / Ferritin Mini Bars */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* 5-Tile ABCDE Indicators */}
              <div className="space-y-3 rounded-xl border border-white/15 bg-cinema/55 p-4">
                <p className="font-mono text-[11px] font-medium tracking-wider text-accent-warm-border uppercase">
                  {t('reportAbcdeLabel')}
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {abcdeItems.map((item) => (
                    <div
                      key={item.code}
                      title={item.label}
                      className="flex flex-col items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 py-2.5 text-center"
                    >
                      <span className="font-mono text-xs font-semibold text-on-anchor">
                        {item.code}
                      </span>
                      <span
                        className={cn(
                          'h-2 w-2 rounded-full',
                          item.ok ? 'bg-success-bg' : 'bg-accent-warm'
                        )}
                        aria-hidden="true"
                      />
                    </div>
                  ))}
                </div>
                <p className="text-xs leading-snug text-on-anchor/80">
                  {t('reportAbcdeA')} · {t('reportAbcdeB')} · {t('reportAbcdeD')}
                </p>
              </div>

              {/* Vitamin D & Ferritin Mini Bars */}
              <div className="space-y-3 rounded-xl border border-white/15 bg-cinema/55 p-4">
                <p className="font-mono text-[11px] font-medium tracking-wider text-accent-warm-border uppercase">
                  {t('reportBiomarkersLabel')}
                </p>
                <div className="space-y-3">
                  {biomarkers.map((bio) => (
                    <div key={bio.name} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-on-anchor">{bio.name}</span>
                        <span className="font-mono text-[11px] text-accent-warm-border tabular-nums">
                          {bio.value} <span className="text-on-anchor/75">/ {bio.norm}</span>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                        <div
                          style={{ width: `${bio.percent}%` }}
                          className="h-full rounded-full bg-accent-warm"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Concise Disclaimer + Single Clean CTA to /book */}
            <div className="flex flex-col gap-4 border-t border-white/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs text-on-anchor/80">
                <ShieldCheck className="h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                <span>{t('reportNote')}</span>
              </div>

              <Button
                asChild
                variant="inverse"
                size="lg"
                className="group w-full shrink-0 border border-accent-warm-border/75 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] transition-[transform,background-color,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm hover:bg-accent-warm-subtle active:translate-y-0 sm:w-auto"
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
