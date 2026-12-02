import type { Locale } from '@/lib/db/types';
import type { AnonymizedClinicalSnapshot } from './types';

export const CLINICAL_PROMPT_VERSION = 'clinical-brief-v1';

const LOCALE_LANGUAGE_NAMES: Record<Locale, string> = {
  az: 'Azerbaijani (Azərbaycan dili, using proper Ə/ə orthography)',
  ru: 'Russian (Русский язык)',
  en: 'English',
};

export function buildClinicalBriefPrompts(
  snapshot: AnonymizedClinicalSnapshot,
  outputLocale: Locale,
  enforcedDisclaimer: string
): { systemPrompt: string; userPrompt: string } {
  const targetLanguage = LOCALE_LANGUAGE_NAMES[outputLocale];

  const systemPrompt = [
    'You are a clinical decision-support assistant preparing a concise pre-visit review brief strictly for a licensed specialist dermatologist.',
    'This output is NEVER shown to the patient and is NOT a medical diagnosis.',
    `Write all prose fields strictly in ${targetLanguage}.`,
    'Return ONLY a valid JSON object matching this exact structure:',
    '{',
    '  "clinicalSummary": "concise clinician summary (20-1200 chars)",',
    '  "differentialConsiderations": [{"condition": "name", "rationale": "brief clinical reasoning", "likelihoodBand": "primary_consideration | secondary_consideration | rule_out"}],',
    '  "redFlags": [{"finding": "warning sign", "urgency": "urgent_same_day | priority_review | monitor", "reason": "clinical reason"}],',
    '  "suggestedFollowUpQuestions": ["2 to 8 targeted history/exam questions"],',
    `  "mandatoryDisclaimer": "${enforcedDisclaimer}"`,
    '}',
    'Do not wrap JSON in markdown fences. Do not invent personal identifiers or definitive diagnoses.',
  ].join('\n');

  const userPrompt = JSON.stringify(
    {
      task: 'pre_visit_clinician_brief',
      outputLocale,
      anonymizedClinicalSnapshot: snapshot,
    },
    null,
    2
  );

  return { systemPrompt, userPrompt };
}
