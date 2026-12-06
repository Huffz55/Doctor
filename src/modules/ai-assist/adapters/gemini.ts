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

const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const CLINICAL_BRIEF_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    clinicalSummary: { type: 'STRING' },
    differentialConsiderations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          condition: { type: 'STRING' },
          rationale: { type: 'STRING' },
          likelihoodBand: {
            type: 'STRING',
            enum: ['primary_consideration', 'secondary_consideration', 'rule_out'],
          },
        },
        required: ['condition', 'rationale', 'likelihoodBand'],
      },
    },
    redFlags: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          finding: { type: 'STRING' },
          urgency: {
            type: 'STRING',
            enum: ['urgent_same_day', 'priority_review', 'monitor'],
          },
          reason: { type: 'STRING' },
        },
        required: ['finding', 'urgency', 'reason'],
      },
    },
    suggestedFollowUpQuestions: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    mandatoryDisclaimer: { type: 'STRING' },
  },
  required: [
    'clinicalSummary',
    'differentialConsiderations',
    'redFlags',
    'suggestedFollowUpQuestions',
    'mandatoryDisclaimer',
  ],
} as const;

interface GeminiCandidatePart {
  text?: string;
  thought?: boolean;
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

  private async requestModel(
    model: string,
    systemPrompt: string,
    userPrompt: string,
    signal: AbortSignal
  ): Promise<Response> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    return this.fetcher(endpoint, {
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
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
          responseSchema: CLINICAL_BRIEF_RESPONSE_SCHEMA,
        },
      }),
      signal,
    });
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

    let response = await this.requestModel(
      this.modelName,
      systemPrompt,
      userPrompt,
      options.signal
    );

    // Gracefully fall back if a previously configured Gemini model is retired (HTTP 404)
    if (response.status === 404 && this.modelName !== FALLBACK_GEMINI_MODEL) {
      response = await this.requestModel(
        FALLBACK_GEMINI_MODEL,
        systemPrompt,
        userPrompt,
        options.signal
      );
    }

    if (!response.ok) {
      throw classifyHttpFailure(response.status, 'Gemini');
    }

    const body = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: GeminiCandidatePart[] } }>;
    };
    const parts = body.candidates?.[0]?.content?.parts ?? [];
    const text =
      parts
        .filter((part) => !part.thought && typeof part.text === 'string')
        .map((part) => part.text)
        .join('')
        .trim() || parts.find((part) => typeof part.text === 'string')?.text?.trim();

    if (!text) {
      throw new AiProviderError('INVALID_JSON', 'Gemini returned empty candidate text');
    }

    return parseAndFinalizeBrief(text, options.enforcedDisclaimer);
  }
}
