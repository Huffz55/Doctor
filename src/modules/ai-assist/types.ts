import { z } from 'zod';
import type { Locale } from '@/lib/db/types';

export const ClinicalBriefSchema = z.object({
  clinicalSummary: z.string().trim().min(20).max(1200),
  differentialConsiderations: z
    .array(
      z.object({
        condition: z.string().trim().min(2).max(160),
        rationale: z.string().trim().min(10).max(400),
        likelihoodBand: z.enum(['primary_consideration', 'secondary_consideration', 'rule_out']),
      })
    )
    .min(1)
    .max(6),
  redFlags: z
    .array(
      z.object({
        finding: z.string().trim().min(5).max(200),
        urgency: z.enum(['urgent_same_day', 'priority_review', 'monitor']),
        reason: z.string().trim().min(10).max(300),
      })
    )
    .max(6),
  suggestedFollowUpQuestions: z.array(z.string().trim().min(5).max(240)).min(2).max(8),
  mandatoryDisclaimer: z.string().trim().min(10),
});

export type ClinicalBrief = z.infer<typeof ClinicalBriefSchema>;

export interface AnonymizedClinicalSnapshot {
  specialtySlug: string;
  ageBand: string;
  sexAtBirth?: string;
  chiefComplaintCategory: string;
  affectedAreas: string[];
  symptomDuration: string;
  symptomSeverity: number;
  symptomProgression: string;
  warningSigns: string[];
  allergies: string[];
  currentMedications: string[];
  priorTreatments: string[];
  comorbidityFlags: string[];
  clinicalNotesScrubbed: string;
}

export interface KnownPatientPii {
  patientName?: string | null;
  patientPhone?: string | null;
}

export interface GenerateBriefOptions {
  outputLocale: Locale;
  enforcedDisclaimer: string;
  signal: AbortSignal;
}

export type AiProviderKind = 'gemini' | 'groq' | 'ollama' | 'disabled';

export type AiErrorCode =
  'TIMEOUT' | 'RATE_LIMITED' | 'INVALID_JSON' | 'PII_GUARD_ABORT' | 'PROVIDER_ERROR';

export class AiProviderError extends Error {
  constructor(
    public readonly code: AiErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export interface AIProviderAdapter {
  readonly provider: AiProviderKind;
  readonly modelName: string;
  generateClinicalBrief(
    snapshot: AnonymizedClinicalSnapshot,
    options: GenerateBriefOptions
  ): Promise<ClinicalBrief>;
}
