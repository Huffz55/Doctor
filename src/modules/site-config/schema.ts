import { z } from 'zod';
import { LocalizedTextSchema, SUPPORTED_LOCALES } from '@/lib/db/types';

export const AnnouncementToneSchema = z.enum(['info', 'warning']);
export type AnnouncementTone = z.infer<typeof AnnouncementToneSchema>;

export const OptionalLocalizedTextSchema = z.object({
  az: z.string().trim(),
  ru: z.string().trim().optional(),
  en: z.string().trim().optional(),
});

export const FeatureFlagsSchema = z.object({
  enableDevices: z.boolean(),
  enableBeforeAfter: z.boolean(),
  enableReviews: z.boolean(),
  enableCertificates: z.boolean(),
  enableOnlineConsultation: z.boolean(),
  enableRegionalSchedule: z.boolean(),
  enableAiAssist: z.boolean(),
  enablePhotoIntake: z.boolean().default(true),
  enableSelfCheckTools: z.boolean().default(true),
});

export type FeatureFlags = z.infer<typeof FeatureFlagsSchema>;
export type FeatureFlagKey = keyof FeatureFlags;

export const SiteConfigSchema = z.object({
  clinicId: z.string().min(1),
  domain: z.string().min(1),
  doctor: z.object({
    fullName: LocalizedTextSchema,
    title: LocalizedTextSchema,
    subtitle: LocalizedTextSchema,
    mission: LocalizedTextSchema,
    experienceYears: z.number().int().positive(),
    portraitUrl: z.string().min(1),
    introVideoUrl: z.string().url().optional(),
  }),
  primaryClinic: z.object({
    name: LocalizedTextSchema,
    addressLine: LocalizedTextSchema,
    district: LocalizedTextSchema,
    city: LocalizedTextSchema,
    postalCode: z.string().min(1),
    phoneDisplay: z.string().min(1),
    phoneHref: z.string().min(1),
    whatsappDigits: z.string().regex(/^\d{8,15}$/),
    email: z.email(),
    weekdayHours: z.string().min(1),
    mapDirectionsUrl: z.string().url(),
    coordinatesLabel: z.string().min(1),
  }),
  socials: z.object({
    whatsapp: z.string().url(),
    facebook: z.string().url(),
    instagram: z.string().url(),
    tiktok: z.string().url(),
    youtube: z.string().url(),
  }),
  regionalSummary: z.object({
    saturdayCities: LocalizedTextSchema,
    sundayCities: LocalizedTextSchema,
  }),
  ratingSummary: z.object({
    score: z.number().min(1).max(5),
    reviewCount: z.number().int().nonnegative(),
    sourceLabel: z.string().min(1),
    sourceUrl: z.string().url().optional(),
  }),
  locales: z.object({
    supported: z.tuple([
      z.literal(SUPPORTED_LOCALES[0]),
      z.literal(SUPPORTED_LOCALES[1]),
      z.literal(SUPPORTED_LOCALES[2]),
    ]),
    defaultLocale: z.enum(SUPPORTED_LOCALES),
    doctorWorkingLocale: z.enum(SUPPORTED_LOCALES),
  }),
  retention: z.object({
    defaultDays: z.number().int().min(30).max(3650),
  }),
  consent: z.object({
    currentVersion: z.string().min(1),
  }),
  booking: z.object({
    referenceCodePrefix: z
      .string()
      .regex(/^[A-Z]{2,5}$/, 'Reference prefix must be 2–5 uppercase ASCII letters'),
    intakeLinkTtlMinutes: z.number().int().min(15).max(1440),
  }),
  disclaimers: z.object({
    publicMedical: LocalizedTextSchema,
    clinicianAi: LocalizedTextSchema,
  }),
  announcement: z
    .object({
      enabled: z.boolean(),
      text: OptionalLocalizedTextSchema,
      tone: AnnouncementToneSchema,
    })
    .default({
      enabled: false,
      text: { az: '', ru: '', en: '' },
      tone: 'info',
    }),
  features: FeatureFlagsSchema,
});

export type SiteConfig = z.infer<typeof SiteConfigSchema>;
