import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';
import type { Locale } from '@/lib/db/types';
import { buildClinicalOgImage } from '@/lib/seo/og-card';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export const alt = 'Dr. Pərviz Dadaşov — Dermatoveneroloq, Trixoloq, Kosmetoloq';

export default async function OpenGraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale: Locale = hasLocale(routing.locales, rawLocale) ? rawLocale : 'az';
  return buildClinicalOgImage(locale);
}
