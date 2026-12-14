import { ArrowUpRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';

interface SymptomQuickNavProps {
  locale: Locale;
}

const SYMPTOM_ROUTES: ReadonlyArray<{
  key: 'acne' | 'hairLoss' | 'pigmentation' | 'moleCheck' | 'rejuvenation' | 'redness';
  href: string;
}> = [
  { key: 'acne', href: '/specialties/dermatologiya' },
  { key: 'hairLoss', href: '/specialties/trixologiya' },
  { key: 'pigmentation', href: '/specialties/lazer-dermatologiyasi' },
  { key: 'moleCheck', href: '/specialties/dermatocerrahiyye' },
  { key: 'rejuvenation', href: '/specialties/kosmetologiya' },
  { key: 'redness', href: '/specialties/dermatologiya' },
];

export async function SymptomQuickNav({ locale }: SymptomQuickNavProps) {
  const t = await getTranslations({ locale, namespace: 'home' });

  return (
    <nav
      aria-label={t('symptomNav.label')}
      data-testid="symptom-quick-nav"
      className="flex flex-col gap-4 border-b border-hairline pb-8 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex shrink-0 items-center gap-2.5 text-xs font-medium tracking-[0.06em] text-accent-warm-ink">
        <span className="h-px w-6 bg-accent-warm" aria-hidden="true" />
        <span>{t('symptomNav.label')}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {SYMPTOM_ROUTES.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            data-testid={`symptom-pill-${item.key}`}
            className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline bg-canvas px-4 py-2 text-sm font-medium text-ink transition-all duration-200 hover:border-accent-warm hover:bg-surface-elevated hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>{t(`symptomNav.items.${item.key}`)}</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-ink-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </Link>
        ))}
      </div>
    </nav>
  );
}
