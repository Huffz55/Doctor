import { defineRouting } from 'next-intl/routing';
import { SUPPORTED_LOCALES } from '@/lib/i18n/locales';

export const routing = defineRouting({
  locales: SUPPORTED_LOCALES,
  defaultLocale: 'az',
  localePrefix: 'as-needed',
  localeDetection: false,
});
