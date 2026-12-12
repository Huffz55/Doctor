'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  Pause,
  Play,
  ScanLine,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { EDITORIAL_EASE, EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const SCENE_DURATION_MS = 8500;
const SCENE_COUNT = 3;

export function AiScanShowcase() {
  const t = useTranslations('aiShowcase');
  const prefersReducedMotion = useReducedMotion();
  const [activeScene, setActiveScene] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [cycleKey, setCycleKey] = useState<number>(0);

  const effectivePlaying = isPlaying && !prefersReducedMotion;

  useEffect(() => {
    if (!effectivePlaying) return;
    const timer = window.setInterval(() => {
      setActiveScene((prev) => (prev + 1) % SCENE_COUNT);
      setCycleKey((k) => k + 1);
    }, SCENE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [effectivePlaying]);

  const handleSelectScene = (index: number) => {
    setActiveScene(index);
    setCycleKey((k) => k + 1);
  };

  const scenes = [
    {
      index: 0,
      tab: t('step1Tab'),
      title: t('step1Title'),
      desc: t('step1Desc'),
    },
    {
      index: 1,
      tab: t('step2Tab'),
      title: t('step2Title'),
      desc: t('step2Desc'),
    },
    {
      index: 2,
      tab: t('step3Tab'),
      title: t('step3Title'),
      desc: t('step3Desc'),
    },
  ];

  const currentScene = scenes[activeScene] ?? scenes[0]!;

  const telemetryBars = [
    {
      label: t('step2Badge1'),
      metric: '94%',
      percent: 94,
    },
    {
      label: t('step2Badge2'),
      metric: 'ABCDE',
      percent: 88,
    },
    {
      label: t('step2Badge3'),
      metric: '2 / 2',
      percent: 100,
    },
  ];

  const abcdeItems = [
    { code: 'A', label: t('reportAbcdeA'), ok: true },
    { code: 'B', label: t('reportAbcdeB'), ok: true },
    { code: 'C', label: t('reportAbcdeC'), ok: false },
    { code: 'D', label: t('reportAbcdeD'), ok: true },
    { code: 'E', label: t('reportAbcdeE'), ok: false },
  ];

  const biomarkers = [
    { name: 'Vitamin D', value: '14.2 ng/mL', norm: '30+', percent: 38, attention: true },
    { name: 'Ferritin', value: '11.8 ng/mL', norm: '40+', percent: 29, attention: true },
  ];

  return (
    <div className="space-y-8 text-on-anchor lg:space-y-10" data-testid="ai-showcase-stage">
      {/* Header row with Play/Pause control on full-bleed Deep Editorial Petrol canvas */}
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <EditorialReveal direction="fromLeft" className="max-w-2xl space-y-3">
          <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
            {t('title')}
          </h2>
          <p className="text-base leading-relaxed text-on-anchor-muted">{t('subtitle')}</p>
        </EditorialReveal>

        <EditorialReveal direction="fromRight" className="shrink-0">
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            aria-pressed={!effectivePlaying}
            data-testid="ai-showcase-toggle"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-on-anchor/25 bg-on-anchor/10 px-4 py-2 text-xs font-medium text-on-anchor backdrop-blur-md transition-colors hover:border-accent-warm/70 hover:bg-on-anchor/16"
          >
            {effectivePlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
                <span>{t('pauseLabel')}</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
                <span>{t('playLabel')}</span>
              </>
            )}
          </button>
        </EditorialReveal>
      </div>

      {/* Main Seamless Dark Petrol Clinical Intelligence Stage */}
      <EditorialReveal direction="fromBottom" duration={0.75}>
        <div className="scan-stage-backdrop overflow-hidden rounded-2xl border border-on-anchor/15 text-on-anchor shadow-[0_28px_70px_-32px_rgba(0,0,0,0.55)]">
          {/* Story-Style Progress Bars + Clickable Step Tabs */}
          <div
            role="tablist"
            aria-label={t('title')}
            className="grid grid-cols-1 gap-3 border-b border-on-anchor/12 p-4 sm:grid-cols-3 sm:gap-4 sm:p-5 lg:px-7"
          >
            {scenes.map((scene) => {
              const isActive = activeScene === scene.index;
              const isCompleted = scene.index < activeScene;
              return (
                <button
                  key={scene.index}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`ai-showcase-step-${scene.index}`}
                  onClick={() => handleSelectScene(scene.index)}
                  className={cn(
                    'group flex cursor-pointer flex-col gap-2 rounded-xl px-3 py-2.5 text-left transition-colors',
                    isActive ? 'bg-on-anchor/10' : 'bg-transparent hover:bg-on-anchor/5'
                  )}
                >
                  {/* Story Progress Track synced to 8.5s */}
                  <div className="h-1 w-full overflow-hidden rounded-full bg-on-anchor/20">
                    {isActive && effectivePlaying ? (
                      <motion.div
                        key={`prog-${scene.index}-${cycleKey}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: SCENE_DURATION_MS / 1000, ease: 'linear' }}
                        className="h-full w-full origin-left bg-accent-warm"
                      />
                    ) : (
                      <div
                        className={cn(
                          'h-full w-full origin-left transition-transform duration-300',
                          isActive || isCompleted
                            ? 'scale-x-100 bg-accent-warm'
                            : 'scale-x-0 bg-accent-warm'
                        )}
                      />
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium tracking-wider text-accent-warm uppercase">
                      {scene.tab}
                    </span>
                    {isActive && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-accent-warm"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span
                    className={cn(
                      'text-sm font-medium transition-colors',
                      isActive
                        ? 'text-on-anchor'
                        : 'text-on-anchor-muted group-hover:text-on-anchor'
                    )}
                  >
                    {scene.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Stage Viewport (2-Column Editorial Narrative + Live Animated Visual) */}
          <div className="grid min-h-[430px] grid-cols-1 items-center gap-8 p-5 sm:p-7 lg:grid-cols-12 lg:gap-10 lg:p-9">
            {/* Left Narrative Column */}
            <div className="space-y-5 lg:col-span-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`copy-${activeScene}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
                  className="space-y-4"
                >
                  <p className="font-mono text-xs font-medium tracking-[0.12em] text-accent-warm uppercase">
                    {currentScene.tab}
                  </p>
                  <h3 className="font-serif text-2xl font-medium leading-tight tracking-[-0.015em] text-on-anchor sm:text-[1.85rem]">
                    {currentScene.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-on-anchor-muted sm:text-base">
                    {currentScene.desc}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center gap-2.5 rounded-xl border border-on-anchor/15 bg-on-anchor/6 px-4 py-3 text-xs leading-relaxed text-on-anchor-muted">
                <ShieldCheck className="h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                <span>{t('reportNote')}</span>
              </div>
            </div>

            {/* Right Animated Visual Stage */}
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                {/* SCENE 1: Dark-Glass Clinical Upload Console */}
                {activeScene === 0 && (
                  <motion.div
                    key="scene-upload"
                    data-testid="ai-scene-upload"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                    className="rounded-2xl border border-on-anchor/16 bg-on-anchor/[0.04] p-5 text-on-anchor shadow-[0_24px_56px_-22px_rgba(0,0,0,0.55)] backdrop-blur-md sm:p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-on-anchor/12 pb-4">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-accent-warm/35 bg-accent-warm/15 text-accent-warm-border">
                          <UploadCloud className="h-4.5 w-4.5" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-on-anchor">{t('step1Title')}</p>
                          <p className="text-xs text-on-anchor-muted">{t('step1Ready')}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-warm/35 bg-accent-warm/14 px-3 py-1 font-mono text-[11px] font-medium text-accent-warm-border">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>EXIF silindi · Məxfi</span>
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {/* Uploaded Skin Photo Preview Card */}
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12, duration: 0.45, ease: EDITORIAL_EASE }}
                        className="flex flex-col justify-between overflow-hidden rounded-xl border border-on-anchor/14 bg-cinema/65 p-3"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-on-anchor/10 bg-cinema">
                          <Image
                            src="/images/showcase/skin-scan-portrait.jpg"
                            alt={t('step2ImageAlt')}
                            fill
                            loading="eager"
                            sizes="(max-width: 768px) 100vw, 260px"
                            className="object-cover object-top"
                          />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-xs font-medium text-on-anchor">
                            {t('step1FilePhoto')}
                          </span>
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-accent-warm"
                            aria-hidden="true"
                          />
                        </div>
                      </motion.div>

                      {/* Rich Lab Document Preview Card */}
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.24, duration: 0.45, ease: EDITORIAL_EASE }}
                        className="flex flex-col justify-between gap-4 rounded-xl border border-on-anchor/14 bg-cinema/65 p-4"
                      >
                        <div className="flex items-start gap-3">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-on-anchor/18 bg-on-anchor/10 text-accent-warm-border">
                            <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-mono text-xs font-medium text-on-anchor">
                              {t('step1FileLab')}
                            </p>
                            <p className="mt-0.5 text-[11px] text-on-anchor-muted">
                              Qan analizi · 2 səhifə
                            </p>
                          </div>
                        </div>

                        {/* Parsed Lab Document Lines */}
                        <div className="space-y-2 border-y border-on-anchor/10 py-3 font-mono text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-on-anchor-muted">Vitamin D</span>
                            <span className="font-medium text-accent-warm-border tabular-nums">
                              14.2 ng/mL
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-on-anchor-muted">Ferritin</span>
                            <span className="font-medium text-accent-warm-border tabular-nums">
                              11.8 ng/mL
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-on-anchor-muted">TSH</span>
                            <span className="font-medium text-on-anchor tabular-nums">
                              2.1 mIU/L
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-medium text-on-anchor/90">
                          <ShieldCheck
                            className="h-4 w-4 shrink-0 text-accent-warm"
                            aria-hidden="true"
                          />
                          <span>{t('step1Shield')}</span>
                        </div>
                      </motion.div>
                    </div>
                  </motion.div>
                )}

                {/* SCENE 2: Optical AI Skin Scanning Viewfinder */}
                {activeScene === 1 && (
                  <motion.div
                    key="scene-scan"
                    data-testid="ai-scene-scan"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                    className="grid grid-cols-1 items-center gap-5 sm:grid-cols-12"
                  >
                    {/* High-Resolution Skin Portrait with Viewfinder + Full-Frame Laser Sweep */}
                    <div className="relative mx-auto w-full max-w-[300px] sm:col-span-7 sm:max-w-none">
                      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-accent-warm/45 bg-cinema shadow-[0_24px_48px_-16px_rgba(0,0,0,0.55)]">
                        <Image
                          src="/images/showcase/skin-scan-portrait.jpg"
                          alt={t('step2ImageAlt')}
                          fill
                          loading="eager"
                          sizes="(max-width: 768px) 300px, 380px"
                          className="object-cover object-top"
                        />

                        {/* Subtle Clinical SVG Measurement Grid + Forehead & Cheekbone Markers (off eyes) */}
                        <svg
                          viewBox="0 0 320 400"
                          className="pointer-events-none absolute inset-0 h-full w-full opacity-65"
                          aria-hidden="true"
                        >
                          <defs>
                            <pattern
                              id="clinical-scan-grid"
                              width="32"
                              height="32"
                              patternUnits="userSpaceOnUse"
                            >
                              <path
                                d="M 32 0 L 0 0 0 32"
                                fill="none"
                                stroke="rgba(232,217,190,0.2)"
                                strokeWidth="0.7"
                              />
                            </pattern>
                          </defs>
                          <rect width="320" height="400" fill="url(#clinical-scan-grid)" />
                          {/* Forehead skin zone marker */}
                          <circle
                            cx="138"
                            cy="132"
                            r="13"
                            fill="none"
                            stroke="rgba(255,249,237,0.85)"
                            strokeWidth="1.1"
                          />
                          <circle cx="138" cy="132" r="2.5" fill="rgba(197,157,95,0.95)" />
                          <line
                            x1="151"
                            y1="132"
                            x2="188"
                            y2="120"
                            stroke="rgba(232,217,190,0.6)"
                            strokeWidth="0.8"
                          />
                          {/* Cheekbone skin zone marker */}
                          <circle
                            cx="202"
                            cy="262"
                            r="16"
                            fill="none"
                            stroke="rgba(255,249,237,0.88)"
                            strokeWidth="1.2"
                          />
                          <circle cx="202" cy="262" r="3" fill="rgba(197,157,95,0.95)" />
                          <line
                            x1="218"
                            y1="262"
                            x2="254"
                            y2="252"
                            stroke="rgba(232,217,190,0.65)"
                            strokeWidth="0.8"
                          />
                        </svg>

                        {/* Precision Viewfinder Corner Brackets */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-4 top-4 h-7 w-7 border-l-2 border-t-2 border-accent-warm"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-4 top-4 h-7 w-7 border-r-2 border-t-2 border-accent-warm"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-4 left-4 h-7 w-7 border-b-2 border-l-2 border-accent-warm"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-4 right-4 h-7 w-7 border-b-2 border-r-2 border-accent-warm"
                        />

                        {/* Full-Height Sweeping Laser Beam (GPU translate3d relative to full frame) */}
                        {!prefersReducedMotion && (
                          <div
                            aria-hidden="true"
                            data-testid="ai-scan-beam"
                            className="clinical-scan-sweep pointer-events-none absolute inset-0 z-10"
                          >
                            <div className="mx-3">
                              <div className="scan-beam-trail h-14 w-full" />
                              <div className="scan-beam-line h-[2px] w-full rounded-full" />
                            </div>
                          </div>
                        )}

                        {/* Bottom live status pill */}
                        <div className="absolute bottom-3.5 left-4 right-4 z-20 flex items-center justify-between rounded-lg border border-on-anchor/20 bg-cinema/88 px-3 py-2 text-xs text-on-anchor backdrop-blur-sm">
                          <span className="flex items-center gap-2 font-medium">
                            <ScanLine className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
                            <span>{t('step2ScanStatus')}</span>
                          </span>
                          <span className="font-mono text-[11px] text-accent-warm tabular-nums">
                            ABCDE
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Live Telemetry Bars */}
                    <div className="space-y-3.5 sm:col-span-5">
                      {telemetryBars.map((bar, idx) => (
                        <motion.div
                          key={bar.label}
                          initial={prefersReducedMotion ? false : { opacity: 0, x: 18 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            delay: 0.2 + idx * 0.25,
                            duration: 0.45,
                            ease: EDITORIAL_EASE,
                          }}
                          className="space-y-2.5 rounded-xl border border-on-anchor/16 bg-on-anchor/[0.06] px-4 py-3.5 backdrop-blur-md"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium leading-snug text-on-anchor sm:text-sm">
                              {bar.label}
                            </span>
                            <span className="shrink-0 font-mono text-xs font-semibold text-accent-warm-border tabular-nums">
                              {bar.metric}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-on-anchor/14">
                            <motion.div
                              initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                delay: 0.3 + idx * 0.25,
                                duration: 0.9,
                                ease: EDITORIAL_EASE,
                              }}
                              style={{ width: `${bar.percent}%` }}
                              className="h-full origin-left rounded-full bg-accent-warm"
                            />
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* SCENE 3: Executive Dark-Glass Clinical Intelligence Report Console */}
                {activeScene === 2 && (
                  <motion.div
                    key="scene-report"
                    data-testid="ai-scene-report"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -12 }}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                    className="rounded-2xl border border-accent-warm/35 bg-cinema/82 p-5 text-on-anchor shadow-[0_28px_60px_-20px_rgba(0,0,0,0.6)] backdrop-blur-md sm:p-6"
                  >
                    {/* Console Header Bar with Compact Scanned Thumbnail */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-on-anchor/14 pb-4">
                      <div className="flex items-center gap-3">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-accent-warm/45 bg-cinema">
                          <Image
                            src="/images/showcase/skin-scan-portrait.jpg"
                            alt={t('step2ImageAlt')}
                            fill
                            loading="eager"
                            sizes="48px"
                            className="object-cover object-top"
                          />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-serif text-base font-medium text-on-anchor sm:text-lg">
                              {t('reportHeading')}
                            </p>
                            <span className="rounded border border-on-anchor/18 bg-on-anchor/8 px-1.5 py-0.5 font-mono text-[11px] text-accent-warm-border tabular-nums">
                              {t('reportCode')}
                            </span>
                          </div>
                          <p className="text-xs text-on-anchor-muted">{t('reportPriorityLabel')}</p>
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-2 rounded-full border border-accent-warm/45 bg-accent-warm/15 px-3 py-1.5 text-xs font-medium text-accent-warm-border">
                        <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('reportPriorityValue')}</span>
                      </div>
                    </div>

                    {/* 2-Column Telemetry Grid: ABCDE Visual Matrix + Lab Biomarker Mini-Bars */}
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {/* ABCDE Visual Matrix */}
                      <div className="space-y-2.5 rounded-xl border border-on-anchor/12 bg-on-anchor/[0.04] p-3.5">
                        <p className="font-mono text-[11px] font-medium tracking-wider text-accent-warm uppercase">
                          {t('reportAbcdeLabel')}
                        </p>
                        <div className="grid grid-cols-5 gap-1.5">
                          {abcdeItems.map((item) => (
                            <div
                              key={item.code}
                              title={item.label}
                              className="flex flex-col items-center gap-1 rounded-lg border border-on-anchor/12 bg-cinema/70 py-2 text-center"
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
                        <p className="text-[11px] leading-relaxed text-on-anchor-muted">
                          {t('reportAbcdeA')} · {t('reportAbcdeB')} · {t('reportAbcdeD')}
                        </p>
                      </div>

                      {/* Lab Biomarker Mini-Bars */}
                      <div className="space-y-2.5 rounded-xl border border-on-anchor/12 bg-on-anchor/[0.04] p-3.5">
                        <p className="font-mono text-[11px] font-medium tracking-wider text-accent-warm uppercase">
                          Biomarker göstəriciləri
                        </p>
                        <div className="space-y-2.5">
                          {biomarkers.map((bio) => (
                            <div key={bio.name} className="space-y-1">
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="font-medium text-on-anchor">{bio.name}</span>
                                <span className="font-mono text-[11px] text-accent-warm-border tabular-nums">
                                  {bio.value}{' '}
                                  <span className="text-on-anchor-muted">/ {bio.norm}</span>
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-on-anchor/14">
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

                    {/* Visual Observations & Pre-Visit Physician Questions */}
                    <div className="mt-4 grid grid-cols-1 gap-4 border-t border-on-anchor/12 pt-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-accent-warm-border">
                          {t('reportVisualLabel')}
                        </p>
                        <p className="text-xs leading-relaxed text-on-anchor/88">
                          {t('reportVisualValue')}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-accent-warm-border">
                          {t('reportQuestionsLabel')}
                        </p>
                        <ul className="space-y-1 text-xs leading-relaxed text-on-anchor/88">
                          <li className="flex items-start gap-1.5">
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-warm"
                              aria-hidden="true"
                            />
                            <span>{t('reportQ1')}</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-warm"
                              aria-hidden="true"
                            />
                            <span>{t('reportQ2')}</span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    {/* Confidential Delivery Strip */}
                    <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-on-anchor/14 bg-on-anchor/[0.06] px-3.5 py-2.5 text-xs font-medium text-on-anchor-muted">
                      <ShieldCheck
                        className="h-4 w-4 shrink-0 text-accent-warm"
                        aria-hidden="true"
                      />
                      <span>{t('reportConfidentialBadge')}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </EditorialReveal>

      {/* Single Crisp Ivory CTA right below the console (no redundant 3 photo cards) */}
      <EditorialReveal direction="fromBottom" className="flex justify-center pt-1">
        <Button
          asChild
          variant="inverse"
          size="lg"
          className="w-full border border-accent-warm-border/70 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] hover:bg-accent-warm-subtle sm:w-auto"
        >
          <Link href="/intake">
            {t('ctaButton')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </EditorialReveal>
    </div>
  );
}
