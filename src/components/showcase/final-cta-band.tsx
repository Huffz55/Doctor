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
      data-surface-tone="petrol"
      className="cinema-petrol-band scroll-mt-16 border-t border-accent-warm/25 border-b border-on-anchor/12 py-16 text-on-anchor lg:py-24"
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-col justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
        <div className="max-w-2xl space-y-3.5">
          <h2 className="font-serif text-[clamp(1.65rem,2.6vw,2.35rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
            {t('ctaTitle')}
          </h2>
          <p className="text-base leading-relaxed text-on-anchor-muted">{t('ctaBody')}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
          <Button
            asChild
            variant="inverse"
            size="lg"
            className="border border-accent-warm-border/75 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] hover:bg-accent-warm-subtle"
          >
            <Link href="/book">
              {t('ctaPrimary')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button
            asChild
            variant="inverse-outline"
            size="lg"
            className="border-on-anchor/30 bg-on-anchor/8 text-on-anchor hover:border-accent-warm/70 hover:bg-on-anchor/16"
          >
            <Link href="/intake">{t('ctaSecondary')}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
