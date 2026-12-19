import { ArrowRight, ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';

export async function FinalCtaBand({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const rawConcerns = t.raw('ctaRotatingConcerns');
  const concerns = Array.isArray(rawConcerns)
    ? rawConcerns.filter((item): item is string => typeof item === 'string' && item.length > 0)
    : [];

  return (
    <section
      id="appointment-cta"
      data-band-id="appointment-cta"
      data-surface-tone="canvas"
      className="cta-editorial-surface scroll-mt-16 py-24 text-ink md:py-32"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 text-center sm:px-6 lg:px-8">
        <h2
          data-testid="final-cta-rotating-headline"
          className="font-serif text-[clamp(1.625rem,4.1vw,3.35rem)] font-medium leading-[1.18] tracking-[-0.02em] text-cinema"
        >
          <span className="block">{t('ctaRotatingLead')}</span>
          {concerns.length > 0 && (
            <>
              <span className="sr-only"> {concerns[0]}</span>
              <span aria-hidden="true" className="cta-rotator-window mt-1.5 w-full">
                {concerns.slice(0, 6).map((phrase) => (
                  <span key={phrase} className="cta-rotator-phrase whitespace-nowrap px-1">
                    {phrase}
                  </span>
                ))}
              </span>
            </>
          )}
        </h2>

        <div className="mt-9 flex flex-col items-center gap-4 sm:mt-10">
          <Button asChild variant="primary" size="lg" className="min-w-[210px] rounded-xl px-7">
            <Link href="/book">
              {t('ctaPrimary')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>

          <Link
            href="/specialties"
            className="group inline-flex min-h-[40px] items-center gap-1 text-sm font-medium text-ink-secondary transition-colors duration-200 hover:text-primary"
          >
            <span>{t('ctaViewSpecialties')}</span>
            <ChevronRight
              className="h-4 w-4 text-primary/70 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
