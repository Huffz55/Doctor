import type { AnonymizedClinicalSnapshot, KnownPatientPii } from './types';

export class PiiGuardError extends Error {
  public readonly code = 'PII_GUARD_ABORT' as const;

  constructor(message: string) {
    super(message);
    this.name = 'PiiGuardError';
  }
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_PATTERN = /(?:https?:\/\/|www\.)\S+/gi;
const HANDLE_PATTERN = /(^|[\s(,;:])@[a-zA-Z0-9_.]{3,}/g;
// Matches phone-like digit sequences containing at least 7 digits (with optional +, spaces, dashes, parens)
const PHONE_PATTERN = /(?:\+?\d[\d\s\-().]{6,}\d)/g;
const NATIONAL_ID_PATTERN = /\b(?:fin|pin|id|vəsiqə|паспорт)[:\s#-]*[A-Z0-9]{5,12}\b/gi;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractPhoneDigitFragments(rawPhone: string | null | undefined): string[] {
  if (!rawPhone) return [];
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 7) return [];
  const fragments = new Set<string>([digits, digits.slice(-7)]);
  if (digits.length >= 9) fragments.add(digits.slice(-9));
  return Array.from(fragments);
}

function extractNameTokens(rawName: string | null | undefined): string[] {
  if (!rawName) return [];
  return rawName
    .split(/[\s,.;:/\-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);
}

function scrubString(input: string, knownPii?: KnownPatientPii): string {
  let cleaned = input
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(URL_PATTERN, '[REDACTED_URL]')
    .replace(HANDLE_PATTERN, '$1[REDACTED_HANDLE]')
    .replace(NATIONAL_ID_PATTERN, '[REDACTED_ID]')
    .replace(PHONE_PATTERN, (match) => {
      const digitCount = match.replace(/\D/g, '').length;
      return digitCount >= 7 ? '[REDACTED_PHONE]' : match;
    });

  if (knownPii?.patientName) {
    for (const token of extractNameTokens(knownPii.patientName)) {
      const re = new RegExp(escapeRegex(token), 'giu');
      cleaned = cleaned.replace(re, '[REDACTED_NAME]');
    }
  }

  if (knownPii?.patientPhone) {
    for (const frag of extractPhoneDigitFragments(knownPii.patientPhone)) {
      const spacedPattern = frag.split('').join('[\\s\\-().]*');
      const re = new RegExp(spacedPattern, 'g');
      cleaned = cleaned.replace(re, '[REDACTED_PHONE]');
    }
  }

  return cleaned.trim();
}

function sanitizeStringArray(raw: unknown, knownPii?: KnownPatientPii, maxItems = 12): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => scrubString(item, knownPii))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function sanitizeSafeToken(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 64);
  return trimmed || fallback;
}

/**
 * Mandatory structural PII stripping layer:
 * Constructs a brand-new allowlisted AnonymizedClinicalSnapshot containing ONLY
 * clinical variables. Identity fields (patientName, patientPhone, email, dob, IP)
 * are structurally absent from the output type and scrubbed from free-text notes.
 */
export function stripPiiForClinicalAnalysis(
  rawAnswers: Record<string, unknown>,
  knownPii?: KnownPatientPii
): AnonymizedClinicalSnapshot {
  const rawSeverity = Number(rawAnswers.symptomSeverity);
  const symptomSeverity =
    Number.isFinite(rawSeverity) && rawSeverity >= 1 && rawSeverity <= 10
      ? Math.round(rawSeverity)
      : 5;

  const rawNotes = typeof rawAnswers.clinicalNotes === 'string' ? rawAnswers.clinicalNotes : '';
  const intakeMode = rawAnswers.intakeMode === 'quick_photo' ? 'quick_photo' : 'full';
  const rawPhotoCount = Number(rawAnswers.photoCount);
  const photoCount =
    Number.isFinite(rawPhotoCount) && rawPhotoCount > 0
      ? Math.min(3, Math.round(rawPhotoCount))
      : undefined;

  return {
    specialtySlug: sanitizeSafeToken(rawAnswers.specialtySlug, 'dermatologiya'),
    ...(intakeMode === 'quick_photo' ? { intakeMode } : {}),
    ...(photoCount !== undefined ? { photoCount } : {}),
    ageBand: sanitizeSafeToken(rawAnswers.ageBand, 'unspecified'),
    sexAtBirth:
      typeof rawAnswers.sexAtBirth === 'string' && rawAnswers.sexAtBirth.trim()
        ? rawAnswers.sexAtBirth.trim().slice(0, 32)
        : undefined,
    chiefComplaintCategory: sanitizeSafeToken(rawAnswers.chiefComplaintCategory, 'general'),
    affectedAreas: sanitizeStringArray(rawAnswers.affectedAreas, knownPii, 10),
    symptomDuration: sanitizeSafeToken(rawAnswers.symptomDuration, 'unspecified'),
    symptomSeverity,
    symptomProgression: sanitizeSafeToken(rawAnswers.symptomProgression, 'stable'),
    warningSigns: sanitizeStringArray(rawAnswers.warningSigns, knownPii, 10),
    allergies: sanitizeStringArray(rawAnswers.allergies, knownPii, 12),
    currentMedications: sanitizeStringArray(rawAnswers.currentMedications, knownPii, 12),
    priorTreatments: sanitizeStringArray(rawAnswers.priorTreatments, knownPii, 12),
    comorbidityFlags: sanitizeStringArray(rawAnswers.comorbidityFlags, knownPii, 10),
    clinicalNotesScrubbed: scrubString(rawNotes.slice(0, 1000), knownPii),
  };
}

/**
 * Pre-egress assertion executed immediately before any outbound AI provider request.
 * Throws PiiGuardError ('PII_GUARD_ABORT') if any residual identifier pattern is detected.
 */
export function assertNoPiiInPayload(serializedPayload: string, knownPii?: KnownPatientPii): void {
  if (new RegExp(EMAIL_PATTERN.source, 'i').test(serializedPayload)) {
    throw new PiiGuardError('Outbound AI payload contained an email address');
  }

  const phoneMatches = serializedPayload.match(PHONE_PATTERN) ?? [];
  for (const match of phoneMatches) {
    // Ignore ISO dates like 2026-12-02
    if (/^\d{4}-\d{2}-\d{2}$/.test(match.trim())) continue;
    const digitCount = match.replace(/\D/g, '').length;
    if (digitCount >= 8) {
      throw new PiiGuardError('Outbound AI payload contained a phone-like digit sequence');
    }
  }

  if (knownPii?.patientName) {
    for (const token of extractNameTokens(knownPii.patientName)) {
      const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(token)}(?![\\p{L}\\p{N}])`, 'iu');
      if (re.test(serializedPayload)) {
        throw new PiiGuardError('Outbound AI payload contained a patient name token');
      }
    }
  }

  if (knownPii?.patientPhone) {
    const normalizedPayloadDigits = serializedPayload.replace(/\D/g, '');
    for (const frag of extractPhoneDigitFragments(knownPii.patientPhone)) {
      if (normalizedPayloadDigits.includes(frag)) {
        throw new PiiGuardError('Outbound AI payload contained patient phone digits');
      }
    }
  }
}
