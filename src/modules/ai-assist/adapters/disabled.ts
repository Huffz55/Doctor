import type {
  AIProviderAdapter,
  AnonymizedClinicalSnapshot,
  ClinicalBrief,
  GenerateBriefOptions,
} from '../types';

export class DisabledAdapter implements AIProviderAdapter {
  public readonly provider = 'disabled' as const;
  public readonly modelName = 'disabled';

  async generateClinicalBrief(
    _snapshot: AnonymizedClinicalSnapshot,
    _options: GenerateBriefOptions
  ): Promise<ClinicalBrief> {
    throw new Error('AI clinical decision support is disabled');
  }
}
