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
    <div className="space-y-8 lg:space-y-10">
      <EditorialReveal className="max-w-2xl">
        <h2 className="type-h2">{t('firstVisitTitle')}</h2>
      </EditorialReveal>

      <ol className="grid grid-cols-1 gap-x-8 gap-y-8 border-t border-[var(--border-subtle)] pt-8 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <li
            key={step.num}
            className={[
              'flex flex-col space-y-3',
              index > 0 ? 'lg:border-l lg:border-[var(--border-subtle)] lg:pl-7' : '',
            ].join(' ')}
          >
            <EditorialReveal delay={index * 0.06} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-medium tracking-[0.12em] text-accent-warm-ink tabular-nums">
                  {step.num}
                </span>
                <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-lg font-medium leading-snug text-cinema">
                {step.title}
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">{step.body}</p>
            </EditorialReveal>
          </li>
        ))}
      </ol>
    </div>
  );
}
