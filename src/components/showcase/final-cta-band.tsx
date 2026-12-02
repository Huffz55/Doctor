import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { AnchorBand } from '@/components/layout/surface-band';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';

export async function FinalCtaBand({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });

  return (
    <AnchorBand id="appointment-cta">
      <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-serif text-[clamp(1.5rem,2.2vw,2rem)] font-medium leading-tight tracking-[-0.015em]">
            {t('ctaTitle')}
          </h2>
          <p className="text-base leading-relaxed text-on-anchor-muted">{t('ctaBody')}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
          <Button asChild variant="inverse" size="lg">
            <Link href="/book">
              {t('ctaPrimary')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="inverse-outline" size="lg">
            <Link href="/intake">{t('ctaSecondary')}</Link>
          </Button>
        </div>
      </div>
    </AnchorBand>
  );
}
