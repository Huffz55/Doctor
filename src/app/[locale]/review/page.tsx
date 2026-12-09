import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PatientReviewForm } from '@/components/forms/patient-review-form';
import { routing } from '@/i18n/routing';

export const dynamic = 'force-dynamic';

export default async function PublicReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const query = await searchParams;
  const code = typeof query.code === 'string' ? query.code.trim() : '';

  return (
    <section className="bg-surface-subtle py-10 sm:py-14">
      <div className="mx-auto w-full max-w-xl px-4 sm:px-6">
        <PatientReviewForm locale={locale} code={code} />
      </div>
    </section>
  );
}
