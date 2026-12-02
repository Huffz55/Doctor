import { z } from 'zod';
import {
  SUPPORTED_LOCALES,
  type Locale,
  type LocalizedStringArray,
  type LocalizedText,
} from '@/lib/i18n/locales';

export { SUPPORTED_LOCALES, type Locale, type LocalizedStringArray, type LocalizedText };

export const LocalizedTextSchema = z.object({
  az: z.string().trim().min(1),
  ru: z.string().trim().optional(),
  en: z.string().trim().optional(),
});

export const LocalizedStringArraySchema = z.object({
  az: z.array(z.string().trim().min(1)),
  ru: z.array(z.string().trim().min(1)).optional(),
  en: z.array(z.string().trim().min(1)).optional(),
});

export const FaqItemSchema = z.object({
  question: LocalizedTextSchema,
  answer: LocalizedTextSchema,
});
export type FaqItem = z.infer<typeof FaqItemSchema>;
