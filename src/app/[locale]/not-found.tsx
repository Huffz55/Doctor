import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';

export default async function LocaleNotFound() {
  const tErrors = await getTranslations('errors');
  const tIntake = await getTranslations('intake');

  return (
    <section className="mx-auto flex max-w-[1280px] flex-col items-center justify-center px-4 py-24 text-center sm:px-6 lg:px-8">
      <p className="font-mono text-sm font-medium text-primary tabular-nums">404</p>
      <h1 className="mt-3 font-serif text-3xl font-medium text-ink">{tErrors('notFoundTitle')}</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
        {tErrors('notFoundBody')}
      </p>
      <div className="mt-6">
        <Button asChild>
          <Link href="/">{tIntake('backHome')}</Link>
        </Button>
      </div>
    </section>
  );
}
