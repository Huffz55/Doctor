import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { AnnouncementBanner } from '@/components/layout/announcement-banner';
import { BackToTop } from '@/components/layout/back-to-top';
import { MobileStickyBar } from '@/components/layout/mobile-sticky-bar';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { StickyBookTab } from '@/components/layout/sticky-book-tab';
import { SmoothScrollProvider } from '@/components/motion/smooth-scroll-provider';
import { routing } from '@/i18n/routing';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { buildPhysicianClinicJsonLd, serializeJsonLd } from '@/lib/seo/json-ld';
import { getGlobalSearchIndex, listActiveSpecialties } from '@/modules/clinical-cms';
import { getResolvedClinicConfig } from '@/modules/site-config';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = hasLocale(routing.locales, rawLocale) ? rawLocale : 'az';
  const config = await getResolvedClinicConfig();
  const baseUrl = (process.env.APP_URL ?? `https://${config.domain}`).replace(/\/$/, '');

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const subtitle = resolveLocalized(config.doctor.subtitle, locale);

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: `${doctorName} — ${doctorTitle}`,
      template: `%s | ${doctorName}`,
    },
    description: subtitle,
    alternates: {
      canonical: locale === 'az' ? '/' : `/${locale}`,
      languages: {
        az: '/',
        ru: '/ru',
        en: '/en',
        'x-default': '/',
      },
    },
    openGraph: {
      type: 'website',
      locale,
      siteName: doctorName,
      title: `${doctorName} — ${doctorTitle}`,
      description: subtitle,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const [messages, headerStore, config, specialties, searchIndex] = await Promise.all([
    getMessages(),
    headers(),
    getResolvedClinicConfig(),
    listActiveSpecialties(locale).catch(() => []),
    getGlobalSearchIndex(locale).catch(() => ({
      specialties: [],
      articles: [],
      conditions: [],
      faqs: [],
      locations: [],
    })),
  ]);

  const nonce = headerStore.get('x-nonce') ?? undefined;
  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const jsonLd = buildPhysicianClinicJsonLd(locale, specialties, config);
  const announcementText = config.announcement.enabled
    ? resolveLocalized(config.announcement.text, locale)
    : '';
  const dismissLabel =
    locale === 'ru' ? 'Скрыть уведомление' : locale === 'en' ? 'Dismiss notice' : 'Bildirişi bağla';

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <SmoothScrollProvider />
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className="flex min-h-screen flex-col bg-canvas">
        {config.announcement.enabled && announcementText.trim().length > 0 && (
          <AnnouncementBanner
            text={announcementText}
            tone={config.announcement.tone}
            dismissLabel={dismissLabel}
          />
        )}
        <SiteHeader
          doctorName={doctorName}
          enableBeforeAfter={config.features.enableBeforeAfter}
          enableSelfCheckTools={config.features.enableSelfCheckTools}
          specialties={specialties}
          searchIndex={searchIndex}
        />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter locale={locale} config={config} />
        <StickyBookTab />
        <BackToTop />
        <MobileStickyBar
          phoneHref={config.primaryClinic.phoneHref}
          whatsappDigits={config.primaryClinic.whatsappDigits}
        />
      </div>
    </NextIntlClientProvider>
  );
}
