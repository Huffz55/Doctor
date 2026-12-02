import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type {
  ArticleDetailDTO,
  SpecialtyDetailDTO,
  SpecialtySummaryDTO,
} from '@/modules/clinical-cms';
import { getSiteConfig, type SiteConfig } from '@/modules/site-config';

function getBaseUrl(config: SiteConfig): string {
  return (process.env.APP_URL ?? `https://${config.domain}`).replace(/\/$/, '');
}

function localizedUrl(baseUrl: string, locale: Locale, pathname: string): string {
  const cleanPath = pathname === '/' ? '' : pathname;
  return locale === 'az' ? `${baseUrl}${cleanPath || '/'}` : `${baseUrl}/${locale}${cleanPath}`;
}

/**
 * Safely serializes JSON-LD to prevent inline </script> breakout XSS.
 */
export function serializeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function buildPhysicianClinicJsonLd(
  locale: Locale,
  specialties: SpecialtySummaryDTO[],
  config: SiteConfig = getSiteConfig()
): Record<string, unknown> {
  const baseUrl = getBaseUrl(config);
  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);

  const clinicNode: Record<string, unknown> = {
    '@type': 'MedicalClinic',
    '@id': `${baseUrl}/#clinic`,
    name: clinicName,
    url: localizedUrl(baseUrl, locale, '/'),
    telephone: config.primaryClinic.phoneDisplay,
    email: config.primaryClinic.email,
    medicalSpecialty: specialties.map((s) => s.title),
    address: {
      '@type': 'PostalAddress',
      streetAddress: resolveLocalized(config.primaryClinic.addressLine, locale),
      addressLocality: resolveLocalized(config.primaryClinic.city, locale),
      addressRegion: resolveLocalized(config.primaryClinic.district, locale),
      postalCode: config.primaryClinic.postalCode,
      addressCountry: 'AZ',
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        opens: '09:00',
        closes: '16:00',
      },
    ],
  };

  if (config.features.enableReviews) {
    clinicNode.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: config.ratingSummary.score,
      reviewCount: config.ratingSummary.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Physician',
        '@id': `${baseUrl}/#physician`,
        name: doctorName,
        description: resolveLocalized(config.doctor.subtitle, locale),
        url: localizedUrl(baseUrl, locale, '/'),
        telephone: config.primaryClinic.phoneDisplay,
        email: config.primaryClinic.email,
        medicalSpecialty: specialties.map((s) => s.title),
        worksFor: { '@id': `${baseUrl}/#clinic` },
      },
      clinicNode,
    ],
  };
}

export function buildSpecialtyJsonLd(
  specialty: SpecialtyDetailDTO,
  locale: Locale,
  config: SiteConfig = getSiteConfig()
): Record<string, unknown> {
  const baseUrl = getBaseUrl(config);
  const pageUrl = localizedUrl(baseUrl, locale, `/specialties/${specialty.slug}`);

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'MedicalWebPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: specialty.seoTitle,
      description: specialty.seoDescription,
      inLanguage: locale,
      about: {
        '@type': 'MedicalSpecialty',
        name: specialty.title,
      },
      reviewedBy: { '@id': `${baseUrl}/#physician` },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: resolveLocalized(config.doctor.fullName, locale),
          item: localizedUrl(baseUrl, locale, '/'),
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: specialty.title,
          item: pageUrl,
        },
      ],
    },
  ];

  if (specialty.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: specialty.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildArticleJsonLd(
  article: ArticleDetailDTO,
  locale: Locale,
  config: SiteConfig = getSiteConfig()
): Record<string, unknown> {
  const baseUrl = getBaseUrl(config);
  const pageUrl = localizedUrl(baseUrl, locale, `/guides/${article.slug}`);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': `${pageUrl}#article`,
        headline: article.seoTitle,
        description: article.seoDescription,
        inLanguage: locale,
        datePublished: article.publishedAt ?? undefined,
        author: { '@id': `${baseUrl}/#physician` },
        publisher: { '@id': `${baseUrl}/#clinic` },
        mainEntityOfPage: pageUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: resolveLocalized(config.doctor.fullName, locale),
            item: localizedUrl(baseUrl, locale, '/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: article.title,
            item: pageUrl,
          },
        ],
      },
    ],
  };
}
