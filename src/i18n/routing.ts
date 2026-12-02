import { defineRouting } from 'next-intl/routing';
import { SUPPORTED_LOCALES } from '@/lib/db/types';

export const routing = defineRouting({
  locales: SUPPORTED_LOCALES,
  defaultLocale: 'az',
  localePrefix: 'as-needed',
});
