import { z } from 'zod';
import type { Locale } from '@/lib/db/types';

function optionalClinicalVisualNote(max: number) {
  return z
    .string()
    .nullable()
    .transform((val) => {
      if (val === null) return null;
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((val) => val === null || (val.length >= 5 && val.length <= max), {
      message: `Must be null or between 5 and ${max} characters`,
    })
    .optional();
}

export const VisualFocusRegionSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  radius: z.number().min(4).max(45),
  label: z.string().trim().min(2).max(100),
  severity: z.enum(['low', 'moderate', 'priority']).optional(),
  photoIndex: z.number().int().min(0).max(5).optional(),
});

export type VisualFocusRegion = z.infer<typeof VisualFocusRegionSchema>;

export const LabMetricSchema = z.object({
  name: z.string().trim().min(2).max(80),
  value: z.number(),
  unit: z.string().trim().min(1).max(30),
  refMin: z.number().nullable().optional(),
  refMax: z.number().nullable().optional(),
  refLabel: z.string().trim().min(1).max(60),
  status: z.enum(['low', 'normal', 'high']),
});

export type LabMetric = z.infer<typeof LabMetricSchema>;

export const AbcdeCriterionSchema = z.object({
  letter: z.enum(['A', 'B', 'C', 'D', 'E']),
  title: z.string().trim().min(2).max(60),
  status: z.enum(['clear', 'watch', 'elevated', 'unassessed']),
  note: z.string().trim().min(2).max(200),
});

export type AbcdeCriterion = z.infer<typeof AbcdeCriterionSchema>;

export const ClinicalBriefSchema = z.object({
  clinicalSummary: z.string().trim().min(20).max(1200),
  visualFindings: optionalClinicalVisualNote(800),
  abcdeAssessment: optionalClinicalVisualNote(600),
  imageQualityNote: optionalClinicalVisualNote(400),
  documentFindings: optionalClinicalVisualNote(1000),
  visualFocusRegions: z.array(VisualFocusRegionSchema).max(6).nullable().optional(),
  labMetrics: z.array(LabMetricSchema).max(12).nullable().optional(),
  abcdeMatrix: z.array(AbcdeCriterionSchema).max(5).nullable().optional(),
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

export interface ClinicalImageInput {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  dataBase64: string;
  angleLabel: 'overview' | 'closeup' | 'document';
}

export interface AnonymizedClinicalSnapshot {
  specialtySlug: string;
  intakeMode?: 'full' | 'quick_photo' | 'quick_note';
  photoCount?: number;
  ageBand: string;
  sexAtBirth?: string;
  chiefComplaintCategory: string;
  affectedAreas: string[];
  symptomDuration: string;
  symptomSeverity?: number | null;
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
  images?: ClinicalImageInput[];
}

export type AiProviderKind = 'gemini' | 'groq' | 'ollama' | 'disabled';

export type AiErrorCode =
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'INVALID_JSON'
  | 'PII_GUARD_ABORT'
  | 'PROVIDER_ERROR'
  | 'CONFIG_MISSING';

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
