import { z } from 'zod';

export const SUPPORTED_LOCALES = ['az', 'ru', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const LocalizedTextSchema = z.object({
  az: z.string().trim().min(1),
  ru: z.string().trim().optional(),
  en: z.string().trim().optional(),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const LocalizedStringArraySchema = z.object({
  az: z.array(z.string().trim().min(1)),
  ru: z.array(z.string().trim().min(1)).optional(),
  en: z.array(z.string().trim().min(1)).optional(),
});
export type LocalizedStringArray = z.infer<typeof LocalizedStringArraySchema>;

export const FaqItemSchema = z.object({
  question: LocalizedTextSchema,
  answer: LocalizedTextSchema,
});
export type FaqItem = z.infer<typeof FaqItemSchema>;
