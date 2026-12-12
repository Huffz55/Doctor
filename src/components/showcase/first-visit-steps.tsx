import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';

export async function FirstVisitSteps({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });

  const steps = [
    { num: '01', title: t('firstVisitSteps.step1Title'), body: t('firstVisitSteps.step1Body') },
    { num: '02', title: t('firstVisitSteps.step2Title'), body: t('firstVisitSteps.step2Body') },
    { num: '03', title: t('firstVisitSteps.step3Title'), body: t('firstVisitSteps.step3Body') },
    { num: '04', title: t('firstVisitSteps.step4Title'), body: t('firstVisitSteps.step4Body') },
  ];

  return (
    <div className="relative isolate overflow-hidden py-16 text-on-anchor lg:py-24">
      {/* Full-Bleed Photographic Atmospheric Backdrop + Deep Petrol Scrim */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <Image
          src="/images/showcase/aesthetic-clinic-suite.jpg"
          alt={t('firstVisitTitle')}
          fill
          loading="eager"
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="first-visit-photo-scrim absolute inset-0" aria-hidden="true" />
      </div>

      {/* Foreground Frosted Glass Step Cards */}
      <div className="relative z-10 mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:space-y-12 lg:px-8">
        <EditorialReveal direction="fromLeft" className="max-w-2xl">
          <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
            {t('firstVisitTitle')}
          </h2>
        </EditorialReveal>

        <ol className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {steps.map((step, index) => (
            <li key={step.num} className="h-full">
              <EditorialReveal
                direction={index % 2 === 0 ? 'fromLeft' : 'fromRight'}
                delay={index * 0.08}
                className="flex h-full flex-col space-y-3.5 rounded-2xl border border-on-anchor/18 bg-cinema/58 p-6 shadow-[0_20px_48px_-24px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors duration-200 hover:border-accent-warm/55 hover:bg-cinema/70"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-accent-warm/45 bg-accent-warm/15 font-mono text-xs font-semibold text-accent-warm-border tabular-nums">
                  {step.num}
                </span>
                <h3 className="font-serif text-lg font-medium leading-snug text-on-anchor">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-on-anchor/86">{step.body}</p>
              </EditorialReveal>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
