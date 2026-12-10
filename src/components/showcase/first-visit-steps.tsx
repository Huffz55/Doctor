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
    <div className="space-y-10">
      <EditorialReveal direction="fromLeft" className="max-w-2xl">
        <h2 className="type-h2">{t('firstVisitTitle')}</h2>
      </EditorialReveal>

      <ol className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <li key={step.num}>
            <EditorialReveal
              direction={index % 2 === 0 ? 'fromLeft' : 'fromRight'}
              delay={index * 0.08}
              className="space-y-3 border-t border-accent-warm-border pt-5"
            >
              <span className="font-mono text-sm font-medium text-accent-warm-ink tabular-nums">
                {step.num}
              </span>
              <h3 className="text-base font-semibold leading-snug text-ink">{step.title}</h3>
              <p className="text-sm leading-relaxed text-ink-secondary">{step.body}</p>
            </EditorialReveal>
          </li>
        ))}
      </ol>
    </div>
  );
}
