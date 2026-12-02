import { buildClinicalBriefPrompts } from '../prompts';
import {
  AiProviderError,
  type AIProviderAdapter,
  type AnonymizedClinicalSnapshot,
  type ClinicalBrief,
  type GenerateBriefOptions,
} from '../types';
import { classifyHttpFailure, parseAndFinalizeBrief } from './shared';

export interface GroqAdapterConfig {
  apiKey: string;
  model: string;
  fetcher?: typeof fetch;
}

export class GroqAdapter implements AIProviderAdapter {
  public readonly provider = 'groq' as const;
  public readonly modelName: string;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(config: GroqAdapterConfig) {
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

    const response = await this.fetcher('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: options.signal,
    });

    if (!response.ok) {
      throw classifyHttpFailure(response.status, 'Groq');
    }

    const body = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = body.choices?.[0]?.message?.content;
    if (!text) {
      throw new AiProviderError('INVALID_JSON', 'Groq returned empty message content');
    }

    return parseAndFinalizeBrief(text, options.enforcedDisclaimer);
  }
}
