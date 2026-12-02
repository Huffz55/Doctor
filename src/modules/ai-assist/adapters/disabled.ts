import type { AIProviderAdapter, ClinicalBrief } from '../types';

export class DisabledAdapter implements AIProviderAdapter {
  public readonly provider = 'disabled' as const;
  public readonly modelName = 'disabled';

  async generateClinicalBrief(): Promise<ClinicalBrief> {
    throw new Error('AI clinical decision support is disabled');
  }
}
