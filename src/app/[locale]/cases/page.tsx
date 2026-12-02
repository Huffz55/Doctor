import { Shield } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { BeforeAfterShowcase } from '@/components/showcase/before-after-showcase';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import { getBeforeAfterGallery } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function CasesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const config = getSiteConfig();
  const [gallery, tCases, tNav, tDisclaimer] = await Promise.all([
    getBeforeAfterGallery(locale, { config }),
    getTranslations({ locale, namespace: 'cases' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  return (
    <section className="bg-canvas py-12 md:py-20">
      <div className="mx-auto w-full max-w-[1200px] space-y-12 px-4 sm:px-6 lg:px-8">
        {gallery.enabled ? (
          <>
            <h1 className="sr-only">{tCases('title')}</h1>
            <BeforeAfterShowcase locale={locale} cases={gallery.cases} showAllLink={false} />
          </>
        ) : (
          <div className="mx-auto max-w-xl space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle p-8 text-center">
            <Shield className="mx-auto h-7 w-7 text-primary" aria-hidden="true" />
            <h1 className="font-serif text-2xl font-medium text-ink">{tCases('disabledTitle')}</h1>
            <p className="text-sm leading-relaxed text-ink-secondary">{tCases('disabledBody')}</p>
            <div className="pt-2">
              <Button asChild>
                <Link href="/book">{tNav('book')}</Link>
              </Button>
            </div>
          </div>
        )}

        <MedicalDisclaimer label={tDisclaimer('label')} text={gallery.medicalDisclaimer} />
      </div>
    </section>
  );
}
