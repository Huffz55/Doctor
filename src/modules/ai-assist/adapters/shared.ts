import { AiProviderError, ClinicalBriefSchema, type ClinicalBrief } from '../types';

export function parseAndFinalizeBrief(
  rawModelText: string,
  enforcedDisclaimer: string
): ClinicalBrief {
  const cleaned = rawModelText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new AiProviderError('INVALID_JSON', 'Model response was not valid JSON');
  }

  const validated = ClinicalBriefSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError('INVALID_JSON', 'Model JSON did not match ClinicalBriefSchema');
  }

  // Always enforce clinic-configured non-diagnostic disclaimer verbatim
  return {
    ...validated.data,
    mandatoryDisclaimer: enforcedDisclaimer,
  };
}

export function classifyHttpFailure(status: number, provider: string): AiProviderError {
  if (status === 429) {
    return new AiProviderError('RATE_LIMITED', `${provider} rate limit exceeded`);
  }
  return new AiProviderError('PROVIDER_ERROR', `${provider} returned HTTP ${status}`);
}
