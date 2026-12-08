import { eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  CLINIC_SETTINGS_CACHE_TAG,
  cachePublicRead,
  hasOverrides,
} from '@/lib/cache/public-read-cache';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { clinicSettings } from '@/lib/db/schema';
import { LocalizedTextSchema, type LocalizedText } from '@/lib/db/types';
import { PILOT_CLINIC_CONFIG } from './clinic.config';
import {
  AnnouncementToneSchema,
  OptionalLocalizedTextSchema,
  SiteConfigSchema,
  type AnnouncementTone,
  type SiteConfig,
} from './schema';

export const CLINIC_SETTINGS_SINGLETON_ID = 'default';

export type ClinicSettingsRow = typeof clinicSettings.$inferSelect;

export interface ClinicSettingsDTO {
  clinicName: LocalizedText;
  addressLine: LocalizedText;
  district: LocalizedText;
  city: LocalizedText;
  postalCode: string;
  phoneDisplay: string;
  whatsappDigits: string;
  email: string;
  mapDirectionsUrl: string;
  weekdayHours: string;
  saturdayCities: LocalizedText;
  sundayCities: LocalizedText;
  doctorTitle: LocalizedText;
  experienceYears: number;
  mission: LocalizedText;
  socialWhatsapp: string;
  socialInstagram: string;
  socialFacebook: string;
  socialTiktok: string;
  socialYoutube: string;
  announcementEnabled: boolean;
  announcementText: LocalizedText;
  announcementTone: AnnouncementTone;
  showBeforeAfter: boolean;
  enablePhotoIntake: boolean;
  enableOnlineConsultation: boolean;
  enableSelfCheckTools: boolean;
  updatedAt: string;
}

const SafeHttpUrlSchema = z
  .string()
  .trim()
  .url('Keçərli internet ünvanı daxil edin')
  .refine((value) => value.startsWith('https://') || value.startsWith('http://'), {
    message: 'Ünvan https:// ilə başlamalıdır',
  });

export const UpdateClinicSettingsSchema = z
  .object({
    clinicName: LocalizedTextSchema,
    addressLine: LocalizedTextSchema,
    district: LocalizedTextSchema,
    city: LocalizedTextSchema,
    postalCode: z.string().trim().min(2).max(24),
    phoneDisplay: z.string().trim().min(7).max(40),
    whatsappDigits: z
      .string()
      .trim()
      .transform((v) => normalizeWhatsappDigits(v))
      .refine((v) => /^\d{8,15}$/.test(v), {
        message: 'WhatsApp nömrəsi düzgün formatda deyil',
      }),
    email: z.string().trim().email('Düzgün e-poçt ünvanı daxil edin').max(120),
    mapDirectionsUrl: SafeHttpUrlSchema,
    weekdayHours: z.string().trim().min(3).max(60),
    saturdayCities: LocalizedTextSchema,
    sundayCities: LocalizedTextSchema,
    doctorTitle: LocalizedTextSchema,
    experienceYears: z.coerce.number().int().min(1).max(80),
    mission: LocalizedTextSchema,
    socialWhatsapp: SafeHttpUrlSchema,
    socialInstagram: SafeHttpUrlSchema,
    socialFacebook: SafeHttpUrlSchema,
    socialTiktok: SafeHttpUrlSchema,
    socialYoutube: SafeHttpUrlSchema,
    announcementEnabled: z.boolean(),
    announcementText: OptionalLocalizedTextSchema,
    announcementTone: AnnouncementToneSchema,
    showBeforeAfter: z.boolean(),
    enablePhotoIntake: z.boolean(),
    enableOnlineConsultation: z.boolean(),
    enableSelfCheckTools: z.boolean(),
  })
  .superRefine((val, ctx) => {
    if (val.announcementEnabled && val.announcementText.az.trim().length < 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['announcementText', 'az'],
        message: 'Elan aktiv olduqda elan mətni daxil edilməlidir',
      });
    }
  });

export type UpdateClinicSettingsInput = z.infer<typeof UpdateClinicSettingsSchema>;

export function normalizeWhatsappDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    return `994${digits.slice(1)}`;
  }
  return digits;
}

export function buildPhoneHref(phoneDisplay: string, fallbackDigits: string): string {
  const digits = phoneDisplay.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('994')) {
    return `tel:+${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    return `tel:+994${digits.slice(1)}`;
  }
  if (digits.length >= 7) {
    return `tel:+${digits}`;
  }
  return `tel:+${normalizeWhatsappDigits(fallbackDigits)}`;
}

function normalizeLocalized(
  input: LocalizedText | null | undefined,
  fallback: LocalizedText
): LocalizedText {
  const az = input?.az?.trim() || fallback.az;
  const ru = input?.ru?.trim() || fallback.ru || az;
  const en = input?.en?.trim() || fallback.en || az;
  return { az, ru, en };
}

function normalizeOptionalLocalized(input: LocalizedText | null | undefined): LocalizedText {
  const az = input?.az?.trim() ?? '';
  const ru = input?.ru?.trim() ?? '';
  const en = input?.en?.trim() ?? '';
  return { az, ru, en };
}

export function buildDefaultClinicSettingsValues(base: SiteConfig = PILOT_CLINIC_CONFIG) {
  return {
    id: CLINIC_SETTINGS_SINGLETON_ID,
    clinicName: base.primaryClinic.name,
    addressLine: base.primaryClinic.addressLine,
    district: base.primaryClinic.district,
    city: base.primaryClinic.city,
    postalCode: base.primaryClinic.postalCode,
    phoneDisplay: base.primaryClinic.phoneDisplay,
    whatsappDigits: base.primaryClinic.whatsappDigits,
    email: base.primaryClinic.email,
    mapDirectionsUrl: base.primaryClinic.mapDirectionsUrl,
    weekdayHours: base.primaryClinic.weekdayHours,
    saturdayCities: base.regionalSummary.saturdayCities,
    sundayCities: base.regionalSummary.sundayCities,
    doctorTitle: base.doctor.title,
    experienceYears: base.doctor.experienceYears,
    mission: base.doctor.mission,
    socialWhatsapp: base.socials.whatsapp,
    socialInstagram: base.socials.instagram,
    socialFacebook: base.socials.facebook,
    socialTiktok: base.socials.tiktok,
    socialYoutube: base.socials.youtube,
    announcementEnabled: base.announcement.enabled,
    announcementText: base.announcement.text,
    announcementTone: base.announcement.tone,
    showBeforeAfter: base.features.enableBeforeAfter,
    enablePhotoIntake: base.features.enablePhotoIntake,
    enableOnlineConsultation: base.features.enableOnlineConsultation,
    enableSelfCheckTools: base.features.enableSelfCheckTools,
    updatedAt: new Date(),
  };
}

export function serializeClinicSettingsRow(row: ClinicSettingsRow): ClinicSettingsDTO {
  const tone: AnnouncementTone = row.announcementTone === 'warning' ? 'warning' : 'info';
  return {
    clinicName: normalizeLocalized(row.clinicName, PILOT_CLINIC_CONFIG.primaryClinic.name),
    addressLine: normalizeLocalized(row.addressLine, PILOT_CLINIC_CONFIG.primaryClinic.addressLine),
    district: normalizeLocalized(row.district, PILOT_CLINIC_CONFIG.primaryClinic.district),
    city: normalizeLocalized(row.city, PILOT_CLINIC_CONFIG.primaryClinic.city),
    postalCode: row.postalCode,
    phoneDisplay: row.phoneDisplay,
    whatsappDigits: row.whatsappDigits,
    email: row.email,
    mapDirectionsUrl: row.mapDirectionsUrl,
    weekdayHours: row.weekdayHours,
    saturdayCities: normalizeLocalized(
      row.saturdayCities,
      PILOT_CLINIC_CONFIG.regionalSummary.saturdayCities
    ),
    sundayCities: normalizeLocalized(
      row.sundayCities,
      PILOT_CLINIC_CONFIG.regionalSummary.sundayCities
    ),
    doctorTitle: normalizeLocalized(row.doctorTitle, PILOT_CLINIC_CONFIG.doctor.title),
    experienceYears: row.experienceYears,
    mission: normalizeLocalized(row.mission, PILOT_CLINIC_CONFIG.doctor.mission),
    socialWhatsapp: row.socialWhatsapp,
    socialInstagram: row.socialInstagram,
    socialFacebook: row.socialFacebook,
    socialTiktok: row.socialTiktok,
    socialYoutube: row.socialYoutube,
    announcementEnabled: row.announcementEnabled,
    announcementText: normalizeOptionalLocalized(row.announcementText),
    announcementTone: tone,
    showBeforeAfter: row.showBeforeAfter,
    enablePhotoIntake: row.enablePhotoIntake,
    enableOnlineConsultation: row.enableOnlineConsultation,
    enableSelfCheckTools: row.enableSelfCheckTools,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mergeClinicSettingsIntoConfig(
  base: SiteConfig,
  row: Partial<ClinicSettingsRow> | null | undefined
): SiteConfig {
  if (!row) return base;

  const whatsappDigits = row.whatsappDigits
    ? normalizeWhatsappDigits(row.whatsappDigits)
    : base.primaryClinic.whatsappDigits;
  const phoneDisplay = row.phoneDisplay?.trim() || base.primaryClinic.phoneDisplay;
  const tone: AnnouncementTone = row.announcementTone === 'warning' ? 'warning' : 'info';

  const candidate: SiteConfig = {
    ...base,
    doctor: {
      ...base.doctor,
      title: normalizeLocalized(row.doctorTitle, base.doctor.title),
      experienceYears:
        typeof row.experienceYears === 'number' &&
        row.experienceYears >= 1 &&
        row.experienceYears <= 80
          ? row.experienceYears
          : base.doctor.experienceYears,
      mission: normalizeLocalized(row.mission, base.doctor.mission),
    },
    primaryClinic: {
      ...base.primaryClinic,
      name: normalizeLocalized(row.clinicName, base.primaryClinic.name),
      addressLine: normalizeLocalized(row.addressLine, base.primaryClinic.addressLine),
      district: normalizeLocalized(row.district, base.primaryClinic.district),
      city: normalizeLocalized(row.city, base.primaryClinic.city),
      postalCode: row.postalCode?.trim() || base.primaryClinic.postalCode,
      phoneDisplay,
      phoneHref: buildPhoneHref(phoneDisplay, whatsappDigits),
      whatsappDigits: /^\d{8,15}$/.test(whatsappDigits)
        ? whatsappDigits
        : base.primaryClinic.whatsappDigits,
      email: row.email?.trim() || base.primaryClinic.email,
      weekdayHours: row.weekdayHours?.trim() || base.primaryClinic.weekdayHours,
      mapDirectionsUrl: row.mapDirectionsUrl?.trim() || base.primaryClinic.mapDirectionsUrl,
    },
    socials: {
      whatsapp: row.socialWhatsapp?.trim() || base.socials.whatsapp,
      instagram: row.socialInstagram?.trim() || base.socials.instagram,
      facebook: row.socialFacebook?.trim() || base.socials.facebook,
      tiktok: row.socialTiktok?.trim() || base.socials.tiktok,
      youtube: row.socialYoutube?.trim() || base.socials.youtube,
    },
    regionalSummary: {
      saturdayCities: normalizeLocalized(row.saturdayCities, base.regionalSummary.saturdayCities),
      sundayCities: normalizeLocalized(row.sundayCities, base.regionalSummary.sundayCities),
    },
    announcement: {
      enabled: Boolean(row.announcementEnabled),
      text: normalizeOptionalLocalized(row.announcementText),
      tone,
    },
    features: {
      ...base.features,
      enableBeforeAfter:
        typeof row.showBeforeAfter === 'boolean'
          ? row.showBeforeAfter
          : base.features.enableBeforeAfter,
      enablePhotoIntake:
        typeof row.enablePhotoIntake === 'boolean'
          ? row.enablePhotoIntake
          : base.features.enablePhotoIntake,
      enableOnlineConsultation:
        typeof row.enableOnlineConsultation === 'boolean'
          ? row.enableOnlineConsultation
          : base.features.enableOnlineConsultation,
      enableSelfCheckTools:
        typeof row.enableSelfCheckTools === 'boolean'
          ? row.enableSelfCheckTools
          : base.features.enableSelfCheckTools,
    },
  };

  const parsed = SiteConfigSchema.safeParse(candidate);
  return parsed.success ? parsed.data : base;
}

export async function getOrSeedClinicSettingsRow(
  db: DrizzleDb = getDb(),
  baseConfig: SiteConfig = PILOT_CLINIC_CONFIG
): Promise<ClinicSettingsRow> {
  const [existing] = await db
    .select()
    .from(clinicSettings)
    .where(eq(clinicSettings.id, CLINIC_SETTINGS_SINGLETON_ID))
    .limit(1);

  if (existing) {
    return existing;
  }

  const defaults = buildDefaultClinicSettingsValues(baseConfig);
  await db.insert(clinicSettings).values(defaults).onConflictDoNothing();

  const [seeded] = await db
    .select()
    .from(clinicSettings)
    .where(eq(clinicSettings.id, CLINIC_SETTINGS_SINGLETON_ID))
    .limit(1);

  if (!seeded) {
    return defaults;
  }
  return seeded;
}

export async function updateClinicSettingsRecord(
  input: UpdateClinicSettingsInput,
  db: DrizzleDb = getDb()
): Promise<ClinicSettingsDTO> {
  await getOrSeedClinicSettingsRow(db);

  const now = new Date();
  const [updated] = await db
    .update(clinicSettings)
    .set({
      clinicName: input.clinicName,
      addressLine: input.addressLine,
      district: input.district,
      city: input.city,
      postalCode: input.postalCode,
      phoneDisplay: input.phoneDisplay,
      whatsappDigits: input.whatsappDigits,
      email: input.email,
      mapDirectionsUrl: input.mapDirectionsUrl,
      weekdayHours: input.weekdayHours,
      saturdayCities: input.saturdayCities,
      sundayCities: input.sundayCities,
      doctorTitle: input.doctorTitle,
      experienceYears: input.experienceYears,
      mission: input.mission,
      socialWhatsapp: input.socialWhatsapp,
      socialInstagram: input.socialInstagram,
      socialFacebook: input.socialFacebook,
      socialTiktok: input.socialTiktok,
      socialYoutube: input.socialYoutube,
      announcementEnabled: input.announcementEnabled,
      announcementText: input.announcementText,
      announcementTone: input.announcementTone,
      showBeforeAfter: input.showBeforeAfter,
      enablePhotoIntake: input.enablePhotoIntake,
      enableOnlineConsultation: input.enableOnlineConsultation,
      enableSelfCheckTools: input.enableSelfCheckTools,
      updatedAt: now,
    })
    .where(eq(clinicSettings.id, CLINIC_SETTINGS_SINGLETON_ID))
    .returning();

  if (!updated) {
    throw new Error('Failed to update clinic settings');
  }

  return serializeClinicSettingsRow(updated);
}

export interface ResolvedClinicConfigOptions {
  db?: DrizzleDb;
  baseConfig?: SiteConfig;
}

async function loadResolvedClinicConfig(
  opts: ResolvedClinicConfigOptions = {}
): Promise<SiteConfig> {
  const base = opts.baseConfig ?? SiteConfigSchema.parse(PILOT_CLINIC_CONFIG);
  try {
    const db = opts.db ?? getDb();
    const row = await getOrSeedClinicSettingsRow(db, base);
    return mergeClinicSettingsIntoConfig(base, row);
  } catch (error) {
    console.warn('Falling back to static clinic config:', error);
    return base;
  }
}

const cachedResolvedClinicConfig = cachePublicRead(
  'site-config:resolved',
  CLINIC_SETTINGS_CACHE_TAG,
  () => loadResolvedClinicConfig()
);

/**
 * Returns the live clinic configuration resolved from PostgreSQL `clinic_settings`
 * merged over `clinic.config.ts`, cached with tag `clinic-settings`.
 */
export function getResolvedClinicConfig(
  opts: ResolvedClinicConfigOptions = {}
): Promise<SiteConfig> {
  return hasOverrides(opts) ? loadResolvedClinicConfig(opts) : cachedResolvedClinicConfig();
}
