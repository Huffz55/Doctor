import type { MetadataRoute } from 'next';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/db/types';
import { listActiveSpecialties, listPublishedArticleSlugs } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

function buildLocaleUrl(baseUrl: string, locale: Locale, pathname: string): string {
  const suffix = pathname === '/' ? '' : pathname;
  return locale === 'az' ? `${baseUrl}${suffix || '/'}` : `${baseUrl}/${locale}${suffix}`;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const config = getSiteConfig();
  const baseUrl = (process.env.APP_URL ?? `https://${config.domain}`).replace(/\/$/, '');

  const staticPaths = [
    '/',
    '/about',
    '/specialties',
    '/guides',
    '/contact',
    '/book',
    '/intake',
    '/privacy',
    ...(config.features.enableBeforeAfter ? ['/cases'] : []),
  ];

  let specialtyPaths: string[] = [];
  let articlePaths: string[] = [];

  try {
    const [specialties, articleSlugs] = await Promise.all([
      listActiveSpecialties('az'),
      listPublishedArticleSlugs(),
    ]);
    specialtyPaths = specialties.map((s) => `/specialties/${s.slug}`);
    articlePaths = articleSlugs.map((slug) => `/guides/${slug}`);
  } catch {
    // Allow build-time static analysis when DB is unreachable
  }

  const allPaths = [...staticPaths, ...specialtyPaths, ...articlePaths];
  const entries: MetadataRoute.Sitemap = [];

  for (const pathname of allPaths) {
    const languages = Object.fromEntries(
      SUPPORTED_LOCALES.map((loc) => [loc, buildLocaleUrl(baseUrl, loc, pathname)])
    );

    for (const locale of SUPPORTED_LOCALES) {
      entries.push({
        url: buildLocaleUrl(baseUrl, locale, pathname),
        lastModified: new Date(),
        changeFrequency: pathname === '/' ? 'weekly' : 'monthly',
        priority: pathname === '/' ? 1.0 : pathname.startsWith('/specialties/') ? 0.9 : 0.7,
        alternates: { languages },
      });
    }
  }

  return entries;
}
