'use client';

import { useEffect } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tErrors = useTranslations('errors');
  const tIntake = useTranslations('intake');

  useEffect(() => {
    console.error('Locale route error:', error);
  }, [error]);

  return (
    <section className="mx-auto flex max-w-[1280px] flex-col items-center justify-center px-4 py-24 text-center sm:px-6 lg:px-8">
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-surface-subtle text-primary">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-5 font-serif text-3xl font-medium text-ink">{tErrors('errorTitle')}</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
        {tErrors('errorBody')}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={reset}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {tErrors('retry')}
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">{tIntake('backHome')}</Link>
        </Button>
      </div>
    </section>
  );
}
