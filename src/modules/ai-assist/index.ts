import { asc, eq, sql } from 'drizzle-orm';
import { buildFieldAad, encryptField, type EncryptionKeyRing } from '@/lib/crypto/aes-gcm';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { aiAssessments, intakeAttachments } from '@/lib/db/schema';
import { resolveLocalized } from '@/lib/i18n/localize';
import {
  ALLOWED_ATTACHMENT_MIMES,
  decryptAttachmentPayload,
  MAX_ATTACHMENTS_PER_INTAKE,
  type AllowedAttachmentMime,
} from '@/lib/media/image-validation';
import { getSiteConfig, type SiteConfig } from '@/modules/site-config';
import { DisabledAdapter } from './adapters/disabled';
import { GeminiFlashAdapter } from './adapters/gemini';
import { GroqAdapter } from './adapters/groq';
import { OllamaAdapter } from './adapters/ollama';
import { assertNoPiiInPayload, PiiGuardError, stripPiiForClinicalAnalysis } from './pii-stripper';
import { CLINICAL_PROMPT_VERSION } from './prompts';
import {
  AiProviderError,
  ClinicalBriefSchema,
  type AiErrorCode,
  type AIProviderAdapter,
  type AnonymizedClinicalSnapshot,
  type ClinicalImageInput,
  type KnownPatientPii,
} from './types';

export {
  AiProviderError,
  CLINICAL_PROMPT_VERSION,
  ClinicalBriefSchema,
  PiiGuardError,
  assertNoPiiInPayload,
  stripPiiForClinicalAnalysis,
};
export {
  parseTranslatedArticleJson,
  TranslateArticleInputSchema,
  TranslatedArticleOutputSchema,
  translateArticleFromAz,
  type TranslateArticleInput,
  type TranslateArticleOptions,
  type TranslatedArticleOutput,
} from './article-translator';
export type {
  AbcdeCriterion,
  AIProviderAdapter,
  AnonymizedClinicalSnapshot,
  ClinicalBrief,
  ClinicalImageInput,
  KnownPatientPii,
  LabMetric,
  VisualFocusRegion,
} from './types';

export interface AiEnvConfig {
  AI_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  OLLAMA_BASE_URL?: string;
  OLLAMA_MODEL?: string;
  [key: string]: string | undefined;
}

const DEFAULT_AI_TIMEOUT_MS = 20_000;
const MULTIMODAL_AI_TIMEOUT_MS = 30_000;
const RETRY_BUFFER_MS = 2_000;

export function resolveAiProviderAdapter(
  env: AiEnvConfig = process.env,
  config: SiteConfig = getSiteConfig()
): AIProviderAdapter {
  if (!config.features.enableAiAssist) {
    return new DisabledAdapter();
  }

  const provider = env.AI_PROVIDER ?? 'gemini';

  if (provider === 'disabled') {
    return new DisabledAdapter();
  }

  if (provider === 'gemini') {
    const apiKey = env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      // Safe default degradation when free-tier API key is not yet configured
      return new DisabledAdapter();
    }
    return new GeminiFlashAdapter({
      apiKey,
      model: env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    });
  }

  if (provider === 'groq') {
    const apiKey = env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return new DisabledAdapter();
    }
    return new GroqAdapter({
      apiKey,
      model: env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile',
    });
  }

  if (provider === 'ollama') {
    return new OllamaAdapter({
      baseUrl: env.OLLAMA_BASE_URL?.trim() || 'http://localhost:11434',
      model: env.OLLAMA_MODEL?.trim() || 'medgemma:4b',
    });
  }

  return new DisabledAdapter();
}

function resolveErrorCode(error: unknown): AiErrorCode {
  if (error instanceof PiiGuardError) return 'PII_GUARD_ABORT';
  if (error instanceof AiProviderError) return error.code;
  if (error instanceof Error) {
    if (error.name === 'AbortError') return 'TIMEOUT';
    const customCode = (error as Error & { code?: string }).code;
    if (
      customCode === 'TIMEOUT' ||
      customCode === 'RATE_LIMITED' ||
      customCode === 'INVALID_JSON' ||
      customCode === 'PII_GUARD_ABORT' ||
      customCode === 'PROVIDER_ERROR'
    ) {
      return customCode;
    }
  }
  return 'PROVIDER_ERROR';
}

export interface ProcessAssessmentDeps {
  db?: DrizzleDb;
  config?: SiteConfig;
  adapter?: AIProviderAdapter;
  keyRing?: EncryptionKeyRing;
  timeoutMs?: number;
  images?: ClinicalImageInput[];
}

async function loadDecryptedIntakeImages(
  db: DrizzleDb,
  intakeSubmissionId: string,
  keyRing?: EncryptionKeyRing
): Promise<ClinicalImageInput[]> {
  const rows = await db
    .select({
      id: intakeAttachments.id,
      payloadEnc: intakeAttachments.payloadEnc,
      mimeType: intakeAttachments.mimeType,
      angleLabel: intakeAttachments.angleLabel,
    })
    .from(intakeAttachments)
    .where(eq(intakeAttachments.intakeSubmissionId, intakeSubmissionId))
    .orderBy(asc(intakeAttachments.createdAt))
    .limit(MAX_ATTACHMENTS_PER_INTAKE);

  const images: ClinicalImageInput[] = [];
  for (const row of rows) {
    if (!ALLOWED_ATTACHMENT_MIMES.includes(row.mimeType as AllowedAttachmentMime)) {
      continue;
    }
    const bytes = decryptAttachmentPayload(row.payloadEnc, row.id, keyRing);
    images.push({
      mimeType: row.mimeType as AllowedAttachmentMime,
      dataBase64: bytes.toString('base64'),
      angleLabel: row.angleLabel,
    });
  }
  return images;
}

/**
 * Non-blocking clinician-only AI decision support worker invoked via Next.js `after()`.
 * Never throws uncaught errors and never exposes output to patient endpoints.
 */
export async function processIntakeAssessmentAsync(
  intakeSubmissionId: string,
  snapshot: AnonymizedClinicalSnapshot,
  knownPii?: KnownPatientPii,
  deps: ProcessAssessmentDeps = {}
): Promise<void> {
  const db = deps.db ?? getDb();
  const config = deps.config ?? getSiteConfig();
  const adapter = deps.adapter ?? resolveAiProviderAdapter(process.env, config);
  const outputLocale = config.locales.doctorWorkingLocale;
  const enforcedDisclaimer = resolveLocalized(config.disclaimers.clinicianAi, outputLocale);

  const [assessment] = await db
    .select({ id: aiAssessments.id })
    .from(aiAssessments)
    .where(eq(aiAssessments.intakeSubmissionId, intakeSubmissionId))
    .limit(1);

  if (!assessment) {
    return;
  }

  if (adapter.provider === 'disabled') {
    await db
      .update(aiAssessments)
      .set({
        status: 'skipped',
        provider: 'disabled',
        modelName: 'disabled',
        errorCode: null,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(aiAssessments.id, assessment.id));
    return;
  }

  const startedAt = Date.now();
  await db
    .update(aiAssessments)
    .set({
      status: 'processing',
      provider: adapter.provider,
      modelName: adapter.modelName,
      outputLocale,
      promptVersion: CLINICAL_PROMPT_VERSION,
      errorCode: null,
      attemptCount: sql`${aiAssessments.attemptCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(aiAssessments.id, assessment.id));

  let images: ClinicalImageInput[] = [];
  try {
    images =
      deps.images !== undefined
        ? deps.images
        : await loadDecryptedIntakeImages(db, intakeSubmissionId, deps.keyRing);
  } catch {
    images = [];
  }

  const perAttemptTimeoutMs =
    deps.timeoutMs ?? (images.length > 0 ? MULTIMODAL_AI_TIMEOUT_MS : DEFAULT_AI_TIMEOUT_MS);
  // Allow room for 1 automatic transient retry inside GeminiFlashAdapter without premature outer abort
  const outerTimeoutMs =
    deps.timeoutMs !== undefined || adapter.provider !== 'gemini'
      ? perAttemptTimeoutMs
      : perAttemptTimeoutMs * 2 + RETRY_BUFFER_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), outerTimeoutMs);

  try {
    // Final pre-egress PII safety assertion right before external network call
    assertNoPiiInPayload(JSON.stringify(snapshot), knownPii);

    const brief = await adapter.generateClinicalBrief(snapshot, {
      outputLocale,
      enforcedDisclaimer,
      signal: controller.signal,
      images: images.length > 0 ? images : undefined,
    });

    const validatedBrief = ClinicalBriefSchema.parse({
      ...brief,
      mandatoryDisclaimer: enforcedDisclaimer,
    });

    const briefEnc = encryptField(
      JSON.stringify(validatedBrief),
      buildFieldAad('ai_assessments', assessment.id, 'brief_enc'),
      deps.keyRing
    );

    await db
      .update(aiAssessments)
      .set({
        status: 'completed',
        briefEnc,
        redFlagCount: validatedBrief.redFlags.length,
        errorCode: null,
        latencyMs: Date.now() - startedAt,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(aiAssessments.id, assessment.id));
  } catch (error) {
    const errorCode = resolveErrorCode(error);
    await db
      .update(aiAssessments)
      .set({
        status: 'failed',
        errorCode,
        latencyMs: Date.now() - startedAt,
        updatedAt: new Date(),
      })
      .where(eq(aiAssessments.id, assessment.id));
  } finally {
    clearTimeout(timeout);
  }
}
