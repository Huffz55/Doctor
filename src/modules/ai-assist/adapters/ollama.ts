import { buildClinicalBriefPrompts } from '../prompts';
import {
  AiProviderError,
  type AIProviderAdapter,
  type AnonymizedClinicalSnapshot,
  type ClinicalBrief,
  type GenerateBriefOptions,
} from '../types';
import { classifyHttpFailure, parseAndFinalizeBrief } from './shared';

export interface OllamaAdapterConfig {
  baseUrl: string;
  model: string;
  fetcher?: typeof fetch;
}

const BLOCKED_METADATA_PREFIXES = ['169.254.', '100.100.100.200', 'fd00:ec2::254'];

function validateSafeOllamaBaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Unsafe OLLAMA_BASE_URL: invalid URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsafe OLLAMA_BASE_URL: only http/https allowed');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === '0.0.0.0' ||
    host === 'metadata.google.internal' ||
    BLOCKED_METADATA_PREFIXES.some((prefix) => host.startsWith(prefix))
  ) {
    throw new Error(`Unsafe OLLAMA_BASE_URL host "${host}"`);
  }

  return parsed.origin;
}

export class OllamaAdapter implements AIProviderAdapter {
  public readonly provider = 'ollama' as const;
  public readonly modelName: string;
  private readonly baseOrigin: string;
  private readonly fetcher: typeof fetch;

  constructor(config: OllamaAdapterConfig) {
    this.baseOrigin = validateSafeOllamaBaseUrl(config.baseUrl);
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

    const response = await this.fetcher(`${this.baseOrigin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.modelName,
        stream: false,
        format: 'json',
        options: { temperature: 0.2 },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: options.signal,
    });

    if (!response.ok) {
      throw classifyHttpFailure(response.status, 'Ollama');
    }

    const body = (await response.json()) as {
      message?: { content?: string };
    };
    const text = body.message?.content;
    if (!text) {
      throw new AiProviderError('INVALID_JSON', 'Ollama returned empty message content');
    }

    return parseAndFinalizeBrief(text, options.enforcedDisclaimer);
  }
}
