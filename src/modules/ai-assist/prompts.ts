import type { Locale } from '@/lib/db/types';
import type { AnonymizedClinicalSnapshot } from './types';

export const CLINICAL_PROMPT_VERSION = 'clinical-brief-v4';

const LOCALE_LANGUAGE_NAMES: Record<Locale, string> = {
  az: 'Azerbaijani (Azərbaycan dili, using proper Ə/ə orthography)',
  ru: 'Russian (Русский язык)',
  en: 'English',
};

export function buildClinicalBriefPrompts(
  snapshot: AnonymizedClinicalSnapshot,
  outputLocale: Locale,
  enforcedDisclaimer: string,
  opts?: { hasImages?: boolean; hasDocuments?: boolean }
): { systemPrompt: string; userPrompt: string } {
  const targetLanguage = LOCALE_LANGUAGE_NAMES[outputLocale];
  const hasImages = Boolean(opts?.hasImages);
  const hasDocuments = Boolean(opts?.hasDocuments);

  const systemLines = [
    'You are a clinical decision-support assistant preparing a concise pre-visit review brief strictly for a licensed specialist dermatologist.',
    'This output is NEVER shown to the patient and is NOT a medical diagnosis.',
    `Write all prose fields strictly in ${targetLanguage}.`,
    'CRITICAL GROUNDING RULE: NEVER guess, assume, fabricate, or mention patient age group, sex, symptom duration, symptom severity, or disease progression when those fields are "not_specified", "unspecified", null, or absent.',
    'Analyze STRICTLY what the patient actually wrote in "clinicalNotesScrubbed" and what is objectively visible in the attached photograph(s) or medical PDF report(s).',
    ...(hasImages
      ? [
          'Anonymized patient clinical photographs are attached alongside this intake summary.',
          'Examine the visible dermatological morphology carefully without claiming a definitive diagnosis:',
          '- Populate "visualFindings" with concise dermatological morphology observations (lesion appearance, color uniformity, border regularity, scaling, erythema, distribution).',
          '- Populate "visualFocusRegions" with 1 to 3 normalized percentage coordinates ({ x: 0-100, y: 0-100, radius: 6-30, label, severity: "low"|"moderate"|"priority", photoIndex: 0 }) pinpointing the exact visible lesion, erythema, scaling, or hair-thinning focus on the attached photograph(s).',
          '- Populate "abcdeAssessment" and "abcdeMatrix" ONLY when a pigmented lesion, mole, nevus, or melanoma-suspect spot is actually visible or queried. For non-mole inflammatory conditions (acne, rosacea, rash, dermatitis, eczema, psoriasis, hair loss), ALWAYS set BOTH "abcdeAssessment" and "abcdeMatrix" to null.',
          '- When a pigmented lesion or mole IS present, populate "abcdeMatrix" with up to 5 structured A/B/C/D/E criteria ({ letter, title, status: "clear"|"watch"|"elevated"|"unassessed", note }).',
          '- Populate "imageQualityNote" with a calm note ONLY if lighting, focus, or framing limits visual assessment and in-person dermoscopy is needed; otherwise set it to null.',
          '- Evaluate visual red flags (marked asymmetry, irregular borders, multicolored pigmentation, ulceration/bleeding, rapid spreading edema/erythema) together with any reported symptoms to assign accurate urgency levels, even for photo-only quick submissions.',
        ]
      : [
          'No clinical photographs are attached to this submission; set "visualFindings", "abcdeAssessment", "imageQualityNote", "visualFocusRegions", and "abcdeMatrix" to null.',
        ]),
    ...(hasDocuments
      ? [
          'One or more patient laboratory or medical PDF reports are attached.',
          '- Populate "documentFindings" with a concise summary in the target language highlighting out-of-range lab values, key biopsy/ultrasound conclusions, or clinically relevant findings without copying personal identifiers.',
          '- Populate "labMetrics" with structured numeric lab biomarkers extracted from the document ([{ name, value, unit, refMin, refMax, refLabel, status: "low"|"normal"|"high" }]) when quantitative values exist; otherwise set it to null.',
          '- Incorporate urgent lab or pathology red flags into "redFlags" if present.',
        ]
      : [
          'No medical PDF reports are attached to this submission; set "documentFindings" and "labMetrics" to null.',
        ]),
    'Return ONLY a valid JSON object matching this exact structure:',
    '{',
    '  "clinicalSummary": "concise clinician summary (20-1200 chars)",',
    '  "visualFindings": "concise dermatological morphology observations or null",',
    '  "abcdeAssessment": "concise ABCDE screening summary for pigmented lesion/mole or null",',
    '  "imageQualityNote": "calm note if lighting/focus is limited and dermoscopy is needed, or null",',
    '  "documentFindings": "concise summary of out-of-range lab values or key medical report points, or null",',
    '  "visualFocusRegions": [{"x": 50, "y": 48, "radius": 14, "label": "short region label", "severity": "low | moderate | priority", "photoIndex": 0}] or null,',
    '  "labMetrics": [{"name": "Ferritin", "value": 11.8, "unit": "ng/mL", "refMin": 40, "refMax": 150, "refLabel": "optimal 40–150 ng/mL", "status": "low | normal | high"}] or null,',
    '  "abcdeMatrix": [{"letter": "A", "title": "Asimmetriya", "status": "clear | watch | elevated | unassessed", "note": "concise criterion note"}] or null,',
    '  "differentialConsiderations": [{"condition": "name", "rationale": "brief clinical reasoning", "likelihoodBand": "primary_consideration | secondary_consideration | rule_out"}],',
    '  "redFlags": [{"finding": "warning sign", "urgency": "urgent_same_day | priority_review | monitor", "reason": "clinical reason"}],',
    '  "suggestedFollowUpQuestions": ["2 to 8 targeted history/exam questions"],',
    `  "mandatoryDisclaimer": "${enforcedDisclaimer}"`,
    '}',
    'Do not wrap JSON in markdown fences. Do not invent personal identifiers or definitive diagnoses.',
  ];

  const systemPrompt = systemLines.join('\n');

  const task =
    hasImages && hasDocuments
      ? 'pre_visit_clinician_multimodal_brief'
      : hasDocuments
        ? 'pre_visit_clinician_document_brief'
        : hasImages
          ? 'pre_visit_clinician_visual_brief'
          : 'pre_visit_clinician_brief';

  const userPrompt = JSON.stringify(
    {
      task,
      outputLocale,
      hasAttachedClinicalPhotos: hasImages,
      hasAttachedMedicalDocuments: hasDocuments,
      anonymizedClinicalSnapshot: snapshot,
    },
    null,
    2
  );

  return { systemPrompt, userPrompt };
}
