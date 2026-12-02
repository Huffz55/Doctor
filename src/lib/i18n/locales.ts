export const SUPPORTED_LOCALES = ['az', 'ru', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export interface LocalizedText {
  az: string;
  ru?: string;
  en?: string;
}

export interface LocalizedStringArray {
  az: string[];
  ru?: string[];
  en?: string[];
}
