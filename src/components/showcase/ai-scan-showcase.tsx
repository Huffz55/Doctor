'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  Pause,
  Play,
  ScanLine,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { EDITORIAL_EASE, EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const SCENE_DURATION_MS = 4500;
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

  const photoSteps = [
    {
      num: t('card1Num'),
      title: t('card1Title'),
      body: t('card1Body'),
      image: '/images/showcase/clinic-reception.jpg',
      direction: 'fromLeft' as const,
      delay: 0.05,
    },
    {
      num: t('card2Num'),
      title: t('card2Title'),
      body: t('card2Body'),
      image: '/images/showcase/dermoscopy-consultation.jpg',
      direction: 'fromBottom' as const,
      delay: 0.14,
    },
    {
      num: t('card3Num'),
      title: t('card3Title'),
      body: t('card3Body'),
      image: '/images/showcase/laser-treatment-room.jpg',
      direction: 'fromRight' as const,
      delay: 0.22,
    },
  ];

  const scanBadges = [t('step2Badge1'), t('step2Badge2'), t('step2Badge3')];
  const abcdePills = [
    t('reportAbcdeA'),
    t('reportAbcdeB'),
    t('reportAbcdeC'),
    t('reportAbcdeD'),
    t('reportAbcdeE'),
  ];

  return (
    <div className="space-y-10 text-on-anchor lg:space-y-12" data-testid="ai-showcase-stage">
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

      {/* Main Seamless Dark Petrol Technology Stage (no floating box inside cream) */}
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
                  {/* Story Progress Track */}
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
                {/* SCENE 1: Encrypted Photo & Lab Upload */}
                {activeScene === 0 && (
                  <motion.div
                    key="scene-upload"
                    data-testid="ai-scene-upload"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                    className="rounded-2xl border border-on-anchor/15 bg-surface-elevated p-5 text-ink shadow-[0_20px_48px_-18px_rgba(0,0,0,0.45)] sm:p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent-warm-subtle text-accent-warm-ink">
                          <UploadCloud className="h-4.5 w-4.5" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-ink">{t('step1Title')}</p>
                          <p className="text-xs text-ink-muted">{t('step1Ready')}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-1 text-xs font-medium text-success-fg">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>100%</span>
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {/* Uploaded Skin Photo Preview Card */}
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12, duration: 0.45, ease: EDITORIAL_EASE }}
                        className="overflow-hidden rounded-xl border border-hairline bg-canvas p-3"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface-backdrop">
                          <Image
                            src="/images/showcase/skin-scan-portrait.jpg"
                            alt={t('step2ImageAlt')}
                            fill
                            sizes="(max-width: 768px) 100vw, 260px"
                            className="object-cover object-top"
                          />
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-xs font-medium text-ink">
                            {t('step1FilePhoto')}
                          </span>
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-success-fg"
                            aria-hidden="true"
                          />
                        </div>
                      </motion.div>

                      {/* Uploaded Lab Document + Encryption Shield */}
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.26, duration: 0.45, ease: EDITORIAL_EASE }}
                        className="flex flex-col justify-between gap-4 rounded-xl border border-hairline bg-canvas p-4"
                      >
                        <div className="flex items-start gap-3">
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                            <FileText className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-mono text-xs font-medium text-ink">
                              {t('step1FileLab')}
                            </p>
                            <p className="mt-1 text-xs text-ink-secondary">{t('step1Ready')}</p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-hairline">
                            <motion.div
                              initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0.15 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: 1.2, ease: EDITORIAL_EASE }}
                              className="h-full w-full origin-left bg-primary"
                            />
                          </div>
                          <div className="flex items-center gap-2 text-xs font-medium text-primary">
                            <ShieldCheck
                              className="h-4 w-4 shrink-0 text-accent-warm-ink"
                              aria-hidden="true"
                            />
                            <span>{t('step1Shield')}</span>
                          </div>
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
                    {/* High-Resolution Skin Portrait with Viewfinder + Laser Sweep */}
                    <div className="relative mx-auto w-full max-w-[300px] sm:col-span-7 sm:max-w-none">
                      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-accent-warm/50 bg-cinema shadow-[0_24px_48px_-16px_rgba(0,0,0,0.55)]">
                        <Image
                          src="/images/showcase/skin-scan-portrait.jpg"
                          alt={t('step2ImageAlt')}
                          fill
                          sizes="(max-width: 768px) 300px, 380px"
                          className="object-cover object-top"
                        />

                        {/* Subtle Clinical SVG Contour & Measurement Grid Overlay */}
                        <svg
                          viewBox="0 0 320 400"
                          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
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
                                stroke="rgba(232,217,190,0.22)"
                                strokeWidth="0.7"
                              />
                            </pattern>
                          </defs>
                          <rect width="320" height="400" fill="url(#clinical-scan-grid)" />
                          <ellipse
                            cx="160"
                            cy="190"
                            rx="92"
                            ry="120"
                            fill="none"
                            stroke="rgba(197,157,95,0.65)"
                            strokeWidth="1.2"
                            strokeDasharray="5 5"
                          />
                          <circle
                            cx="126"
                            cy="214"
                            r="16"
                            fill="none"
                            stroke="rgba(255,249,237,0.85)"
                            strokeWidth="1.2"
                          />
                          <circle cx="126" cy="214" r="3" fill="rgba(197,157,95,0.95)" />
                          <circle
                            cx="196"
                            cy="196"
                            r="12"
                            fill="none"
                            stroke="rgba(255,249,237,0.75)"
                            strokeWidth="1"
                          />
                          <circle cx="196" cy="196" r="2.5" fill="rgba(197,157,95,0.95)" />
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

                        {/* Smooth Sweeping Horizontal Laser Scan Beam */}
                        {!prefersReducedMotion && (
                          <motion.div
                            aria-hidden="true"
                            initial={{ y: '8%' }}
                            animate={{ y: ['8%', '86%', '8%'] }}
                            transition={{
                              duration: 3.4,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            className="pointer-events-none absolute inset-x-3 top-0 z-10 h-14 will-change-transform"
                          >
                            <div className="scan-beam-trail h-12 w-full" />
                            <div className="scan-beam-line h-[2px] w-full rounded-full" />
                          </motion.div>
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

                    {/* 3 Sequential Glassmorphic Telemetry Pills */}
                    <div className="space-y-3 sm:col-span-5">
                      {scanBadges.map((badge, idx) => (
                        <motion.div
                          key={badge}
                          initial={prefersReducedMotion ? false : { opacity: 0, x: 18 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            delay: 0.25 + idx * 0.35,
                            duration: 0.45,
                            ease: EDITORIAL_EASE,
                          }}
                          className="flex items-start gap-3 rounded-xl border border-accent-warm/30 bg-on-anchor/10 px-4 py-3.5 backdrop-blur-md"
                        >
                          <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-warm/20 text-accent-warm">
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="text-sm font-medium leading-snug text-on-anchor">
                            {badge}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* SCENE 3: Ready Clinical Pre-Assessment Report Card */}
                {activeScene === 2 && (
                  <motion.div
                    key="scene-report"
                    data-testid="ai-scene-report"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -12 }}
                    transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                    className="rounded-2xl border border-accent-warm-border bg-surface-elevated p-5 text-ink shadow-[0_24px_54px_-18px_rgba(0,0,0,0.45)] sm:p-6"
                  >
                    {/* Report Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3.5">
                      <div>
                        <p className="font-serif text-lg font-medium text-ink">
                          {t('reportHeading')}
                        </p>
                        <p className="font-mono text-xs text-ink-muted tabular-nums">
                          {t('reportCode')}
                        </p>
                      </div>
                      <div className="rounded-lg border border-accent-warm-border bg-accent-warm-subtle px-3 py-1.5 text-right">
                        <p className="text-[10px] font-medium text-accent-warm-ink">
                          {t('reportPriorityLabel')}
                        </p>
                        <p className="text-xs font-semibold text-primary">
                          {t('reportPriorityValue')}
                        </p>
                      </div>
                    </div>

                    {/* Visual Observations */}
                    <div className="mt-4 space-y-1.5">
                      <p className="text-xs font-semibold text-primary">{t('reportVisualLabel')}</p>
                      <p className="text-sm leading-relaxed text-ink-secondary">
                        {t('reportVisualValue')}
                      </p>
                    </div>

                    {/* ABCDE Screening Pills */}
                    <div className="mt-4 space-y-2">
                      <p className="text-xs font-semibold text-primary">{t('reportAbcdeLabel')}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {abcdePills.map((pill) => (
                          <span
                            key={pill}
                            className="inline-flex items-center rounded-md border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-ink"
                          >
                            {pill}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Pre-Visit Physician Questions */}
                    <div className="mt-4 space-y-2 border-t border-hairline pt-3.5">
                      <p className="text-xs font-semibold text-primary">
                        {t('reportQuestionsLabel')}
                      </p>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                        <li className="flex items-start gap-2">
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-warm-ink"
                            aria-hidden="true"
                          />
                          <span>{t('reportQ1')}</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-warm-ink"
                            aria-hidden="true"
                          />
                          <span>{t('reportQ2')}</span>
                        </li>
                      </ul>
                    </div>

                    {/* Confidential Delivery Badge */}
                    <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-primary-border bg-primary-subtle px-3.5 py-2.5 text-xs font-medium text-primary">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{t('reportConfidentialBadge')}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </EditorialReveal>

      {/* 3 Cohesive Photo-Backed Step Cards Below the Stage on Deep Editorial Petrol */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {photoSteps.map((step) => (
          <EditorialReveal
            key={step.num}
            direction={step.direction}
            delay={step.delay}
            className="h-full"
          >
            <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-on-anchor/14 bg-on-anchor/[0.05] transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-warm/50 hover:bg-on-anchor/[0.08]">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-cinema">
                <Image
                  src={step.image}
                  alt={step.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div className="photo-editorial-scrim absolute inset-0" aria-hidden="true" />
                <span className="absolute bottom-3 left-3.5 inline-flex items-center rounded-md border border-on-anchor/25 bg-cinema/85 px-2.5 py-1 font-mono text-xs font-medium text-accent-warm tabular-nums">
                  {step.num}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h3 className="font-sans text-base font-semibold text-on-anchor">{step.title}</h3>
                <p className="text-sm leading-relaxed text-on-anchor-muted">{step.body}</p>
              </div>
            </article>
          </EditorialReveal>
        ))}
      </div>

      {/* Prominent Ivory CTA */}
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
