import { Shield } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { BeforeAfterShowcase } from '@/components/showcase/before-after-showcase';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import { getBeforeAfterGallery } from '@/modules/clinical-cms';

export const dynamic = 'force-dynamic';

export default async function CasesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [gallery, tCases, tNav] = await Promise.all([
    getBeforeAfterGallery(locale),
    getTranslations({ locale, namespace: 'cases' }),
    getTranslations({ locale, namespace: 'nav' }),
  ]);

  return (
    <>
      <EditorialPageHero
        variant="editorial"
        eyebrow={tCases('eyebrow')}
        title={tCases('title')}
        subtitle={tCases('subtitle')}
        imageSrc="/images/showcase/dermatology-macro.jpg"
        imageAlt={tCases('title')}
        imageAspect="wide"
      />

      <section className="bg-canvas py-8 md:py-10 lg:py-12">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          {gallery.enabled ? (
            <BeforeAfterShowcase
              locale={locale}
              cases={gallery.cases}
              showAllLink={false}
              showHeading={false}
            />
          ) : (
            <EditorialReveal direction="fromBottom" distance={18}>
              <div className="mx-auto max-w-xl space-y-4 border-y border-[var(--border-subtle)] py-10 text-center">
                <Shield className="mx-auto h-7 w-7 text-accent-warm-ink" aria-hidden="true" />
                <h2 className="font-serif text-2xl font-medium text-ink">
                  {tCases('disabledTitle')}
                </h2>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {tCases('disabledBody')}
                </p>
                <div className="pt-2">
                  <Button asChild>
                    <Link href="/book">{tNav('book')}</Link>
                  </Button>
                </div>
              </div>
            </EditorialReveal>
          )}
        </div>
      </section>
    </>
  );
}
