import { buildClinicalBriefPrompts } from '../prompts';
import {
  AiProviderError,
  type AIProviderAdapter,
  type AnonymizedClinicalSnapshot,
  type ClinicalBrief,
  type GenerateBriefOptions,
} from '../types';
import { classifyHttpFailure, parseAndFinalizeBrief } from './shared';

export interface GeminiAdapterConfig {
  apiKey: string;
  model: string;
  fetcher?: typeof fetch;
}

export class GeminiFlashAdapter implements AIProviderAdapter {
  public readonly provider = 'gemini' as const;
  public readonly modelName: string;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(config: GeminiAdapterConfig) {
    this.apiKey = config.apiKey;
    this.modelName = config.model;
    this.fetcher = config.fetcher ?? fetch;
  }

  async generateClinicalBrief(
    snapshot: AnonymizedClinicalSnapshot,
    options: GenerateBriefOptions
  ): Promise<ClinicalBrief> {
    const { systemPrompt, userPrompt } = buildClinicalBriefPrompts(
      snapshot,
      options.outputLocale,
      options.enforcedDisclaimer
    );

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelName)}:generateContent`;

    const response = await this.fetcher(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: options.signal,
    });

    if (!response.ok) {
      throw classifyHttpFailure(response.status, 'Gemini');
    }

    const body = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new AiProviderError('INVALID_JSON', 'Gemini returned empty candidate text');
    }

    return parseAndFinalizeBrief(text, options.enforcedDisclaimer);
  }
}
