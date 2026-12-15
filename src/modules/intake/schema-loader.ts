import { z } from 'zod';
import { LocalizedTextSchema } from '@/lib/db/types';
import dermatologyV1Raw from './schemas/dermatology-v1.json';

const IntakeOptionSchema = z.object({
  value: z.string().min(1),
  label: LocalizedTextSchema,
});

const IntakeFieldSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['select', 'multiselect', 'scale', 'tags', 'textarea']),
  required: z.boolean(),
  label: LocalizedTextSchema,
  min: z.number().optional(),
  max: z.number().optional(),
  options: z.array(IntakeOptionSchema).optional(),
});

const IntakeStepSchema = z.object({
  id: z.string().min(1),
  title: LocalizedTextSchema,
  fields: z.array(IntakeFieldSchema).min(1),
});

export const IntakeSchemaDefinitionSchema = z.object({
  version: z.string().min(1),
  specialtyFamily: z.string().min(1),
  estimatedMinutes: z.number().int().positive(),
  steps: z.array(IntakeStepSchema).min(1),
});

export type IntakeSchemaDefinition = z.infer<typeof IntakeSchemaDefinitionSchema>;

const DERMATOLOGY_V1_SCHEMA = IntakeSchemaDefinitionSchema.parse(dermatologyV1Raw);

export const ClinicalAnswersSchema = z.object({
  intakeMode: z.enum(['full', 'quick_photo', 'quick_note']).default('full'),
  ageBand: z
    .enum(['under_18', '18_29', '30_44', '45_59', '60_plus', 'unspecified', 'not_specified'])
    .optional()
    .default('not_specified'),
  sexAtBirth: z.enum(['female', 'male', 'prefer_not_to_say', 'not_specified']).optional(),
  chiefComplaintCategory: z.string().trim().min(1).max(64).optional().default('not_specified'),
  affectedAreas: z.array(z.string().trim().min(1).max(64)).max(10).default([]),
  symptomDuration: z
    .enum([
      'under_1_week',
      '1_4_weeks',
      '1_6_months',
      'over_6_months',
      'unspecified',
      'not_specified',
    ])
    .optional()
    .default('not_specified'),
  symptomSeverity: z.coerce.number().int().min(1).max(10).nullable().optional(),
  symptomProgression: z
    .enum(['improving', 'stable', 'worsening', 'recurring_flares', 'unspecified', 'not_specified'])
    .optional()
    .default('not_specified'),
  warningSigns: z.array(z.string().trim().min(1).max(64)).max(10).default([]),
  allergies: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
  currentMedications: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
  priorTreatments: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
  comorbidityFlags: z.array(z.string().trim().min(1).max(64)).max(10).default([]),
  clinicalNotes: z.string().trim().max(1000).optional().default(''),
});

export type ClinicalAnswers = z.infer<typeof ClinicalAnswersSchema>;

export function getIntakeSchema(specialtySlug?: string): IntakeSchemaDefinition {
  // Pilot blueprint maps all 6 dermatology subspecialties to dermatology-v1;
  // future cloned branches add their own JSON schema under src/modules/intake/schemas/.
  void specialtySlug;
  return DERMATOLOGY_V1_SCHEMA;
}
