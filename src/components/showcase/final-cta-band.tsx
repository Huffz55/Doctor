import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';

export async function FinalCtaBand({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });

  return (
    <section
      id="appointment-cta"
      data-band-id="appointment-cta"
      data-surface-tone="canvas"
      className="scroll-mt-16 border-t border-[var(--border-subtle)]/70 bg-canvas py-14 lg:py-20"
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 rounded-2xl border border-accent-warm-border/80 bg-surface-elevated p-7 shadow-[0_20px_50px_-28px_rgba(9,34,53,0.16)] sm:p-10 lg:flex-row lg:items-center lg:p-12">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-serif text-[clamp(1.5rem,2.2vw,2rem)] font-medium leading-tight tracking-[-0.015em] text-ink">
              {t('ctaTitle')}
            </h2>
            <p className="text-base leading-relaxed text-ink-secondary">{t('ctaBody')}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
            <Button asChild variant="primary" size="lg">
              <Link href="/book">
                {t('ctaPrimary')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/intake">{t('ctaSecondary')}</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
