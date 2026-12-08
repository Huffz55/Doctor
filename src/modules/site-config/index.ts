import { PILOT_CLINIC_CONFIG } from './clinic.config';
import {
  SiteConfigSchema,
  type AnnouncementTone,
  type FeatureFlagKey,
  type FeatureFlags,
  type SiteConfig,
} from './schema';

export type { AnnouncementTone, FeatureFlagKey, FeatureFlags, SiteConfig };
export {
  buildDefaultClinicSettingsValues,
  buildPhoneHref,
  CLINIC_SETTINGS_SINGLETON_ID,
  getOrSeedClinicSettingsRow,
  getResolvedClinicConfig,
  mergeClinicSettingsIntoConfig,
  normalizeWhatsappDigits,
  serializeClinicSettingsRow,
  updateClinicSettingsRecord,
  UpdateClinicSettingsSchema,
  type ClinicSettingsDTO,
  type ClinicSettingsRow,
  type ResolvedClinicConfigOptions,
  type UpdateClinicSettingsInput,
} from './settings-store';

export interface SiteConfigEnvOverrides {
  ENABLE_BEFORE_AFTER?: string;
  ENABLE_ONLINE_CONSULTATION?: string;
  ENABLE_AI_ASSIST?: string;
  [key: string]: string | undefined;
}

function parseOptionalBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return fallback;
}

export function getSiteConfig(envOverrides: SiteConfigEnvOverrides = process.env): SiteConfig {
  const merged: SiteConfig = {
    ...PILOT_CLINIC_CONFIG,
    features: {
      ...PILOT_CLINIC_CONFIG.features,
      enableBeforeAfter: parseOptionalBool(
        envOverrides.ENABLE_BEFORE_AFTER,
        PILOT_CLINIC_CONFIG.features.enableBeforeAfter
      ),
      enableOnlineConsultation: parseOptionalBool(
        envOverrides.ENABLE_ONLINE_CONSULTATION,
        PILOT_CLINIC_CONFIG.features.enableOnlineConsultation
      ),
      enableAiAssist: parseOptionalBool(
        envOverrides.ENABLE_AI_ASSIST,
        PILOT_CLINIC_CONFIG.features.enableAiAssist
      ),
    },
  };

  return SiteConfigSchema.parse(merged);
}

/**
 * Plug-and-Play visibility invariant (ADR-0007):
 * A section renders ONLY when its feature flag is enabled AND its dataset is non-empty.
 */
export function isSectionEnabled(
  flag: FeatureFlagKey,
  itemCount: number,
  config: SiteConfig = getSiteConfig()
): boolean {
  return Boolean(config.features[flag] && itemCount > 0);
}

export function getRetentionDeadline(
  from: Date = new Date(),
  config: SiteConfig = getSiteConfig()
): Date {
  const ms = config.retention.defaultDays * 24 * 60 * 60 * 1000;
  return new Date(from.getTime() + ms);
}
