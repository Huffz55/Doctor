import { buildClinicalBriefPrompts } from '../prompts';
import {
  AiProviderError,
  type AIProviderAdapter,
  type AnonymizedClinicalSnapshot,
  type ClinicalBrief,
  type ClinicalImageInput,
  type GenerateBriefOptions,
} from '../types';
import { classifyHttpFailure, parseAndFinalizeBrief } from './shared';

export interface GeminiAdapterConfig {
  apiKey: string;
  model: string;
  fetcher?: typeof fetch;
  retryDelayMs?: number;
}

const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const TEXT_ONLY_TIMEOUT_MS = 20_000;
const MULTIMODAL_TIMEOUT_MS = 30_000;
const DEFAULT_RETRY_DELAY_MS = 800;
const MAX_TRANSIENT_RETRIES = 1;

function isTransientFailure(error: unknown): boolean {
  if (error instanceof AiProviderError) {
    if (
      error.code === 'TIMEOUT' ||
      error.code === 'RATE_LIMITED' ||
      error.code === 'INVALID_JSON'
    ) {
      return true;
    }
    if (error.code === 'PROVIDER_ERROR') {
      return /HTTP 5\d\d/.test(error.message);
    }
    return false;
  }

  if (error instanceof Error) {
    // AbortError / timeout or transient network/fetch errors
    return true;
  }

  return false;
}

function delayWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

const CLINICAL_BRIEF_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    clinicalSummary: { type: 'STRING' },
    visualFindings: { type: 'STRING', nullable: true },
    abcdeAssessment: { type: 'STRING', nullable: true },
    imageQualityNote: { type: 'STRING', nullable: true },
    documentFindings: { type: 'STRING', nullable: true },
    visualFocusRegions: {
      type: 'ARRAY',
      nullable: true,
      items: {
        type: 'OBJECT',
        properties: {
          x: { type: 'NUMBER' },
          y: { type: 'NUMBER' },
          radius: { type: 'NUMBER' },
          label: { type: 'STRING' },
          severity: { type: 'STRING', enum: ['low', 'moderate', 'priority'] },
          photoIndex: { type: 'INTEGER' },
        },
        required: ['x', 'y', 'radius', 'label'],
      },
    },
    labMetrics: {
      type: 'ARRAY',
      nullable: true,
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          value: { type: 'NUMBER' },
          unit: { type: 'STRING' },
          refMin: { type: 'NUMBER', nullable: true },
          refMax: { type: 'NUMBER', nullable: true },
          refLabel: { type: 'STRING' },
          status: { type: 'STRING', enum: ['low', 'normal', 'high'] },
        },
        required: ['name', 'value', 'unit', 'refLabel', 'status'],
      },
    },
    abcdeMatrix: {
      type: 'ARRAY',
      nullable: true,
      items: {
        type: 'OBJECT',
        properties: {
          letter: { type: 'STRING', enum: ['A', 'B', 'C', 'D', 'E'] },
          title: { type: 'STRING' },
          status: { type: 'STRING', enum: ['clear', 'watch', 'elevated', 'unassessed'] },
          note: { type: 'STRING' },
        },
        required: ['letter', 'title', 'status', 'note'],
      },
    },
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

type GeminiRequestPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export class GeminiFlashAdapter implements AIProviderAdapter {
  public readonly provider = 'gemini' as const;
  public readonly modelName: string;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;
  private readonly retryDelayMs: number;

  constructor(config: GeminiAdapterConfig) {
    this.apiKey = config.apiKey;
    this.modelName = config.model;
    this.fetcher = config.fetcher ?? fetch;
    this.retryDelayMs = config.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  }

  private async requestModel(
    model: string,
    systemPrompt: string,
    userParts: GeminiRequestPart[],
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
        contents: [{ role: 'user', parts: userParts }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 3072,
          responseMimeType: 'application/json',
          responseSchema: CLINICAL_BRIEF_RESPONSE_SCHEMA,
        },
      }),
      signal,
    });
  }

  private buildUserParts(userPrompt: string, images: ClinicalImageInput[]): GeminiRequestPart[] {
    const parts: GeminiRequestPart[] = [{ text: userPrompt }];
    for (const item of images) {
      if (item.mimeType === 'application/pdf') {
        parts.push({
          text: 'Attached medical document or lab report (PDF)',
        });
      } else {
        parts.push({
          text:
            item.angleLabel === 'closeup'
              ? 'Clinical photograph: close-up view'
              : 'Clinical photograph: overview',
        });
      }
      parts.push({
        inlineData: {
          mimeType: item.mimeType,
          data: item.dataBase64,
        },
      });
    }
    return parts;
  }

  private async executeAttempt(
    systemPrompt: string,
    userParts: GeminiRequestPart[],
    enforcedDisclaimer: string,
    outerSignal: AbortSignal,
    timeoutMs: number
  ): Promise<ClinicalBrief> {
    const attemptController = new AbortController();
    const onOuterAbort = () => attemptController.abort(outerSignal.reason);
    if (outerSignal.aborted) {
      attemptController.abort(outerSignal.reason);
    } else {
      outerSignal.addEventListener('abort', onOuterAbort, { once: true });
    }
    const timeout = setTimeout(() => attemptController.abort(), timeoutMs);

    try {
      let response = await this.requestModel(
        this.modelName,
        systemPrompt,
        userParts,
        attemptController.signal
      );

      // Gracefully fall back if a previously configured Gemini model is retired (HTTP 404)
      if (response.status === 404 && this.modelName !== FALLBACK_GEMINI_MODEL) {
        response = await this.requestModel(
          FALLBACK_GEMINI_MODEL,
          systemPrompt,
          userParts,
          attemptController.signal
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

      return parseAndFinalizeBrief(text, enforcedDisclaimer);
    } finally {
      clearTimeout(timeout);
      outerSignal.removeEventListener('abort', onOuterAbort);
    }
  }

  async generateClinicalBrief(
    snapshot: AnonymizedClinicalSnapshot,
    options: GenerateBriefOptions
  ): Promise<ClinicalBrief> {
    const attachments = options.images ?? [];
    const hasImages = attachments.some((item) => item.mimeType !== 'application/pdf');
    const hasDocuments = attachments.some((item) => item.mimeType === 'application/pdf');
    const { systemPrompt, userPrompt } = buildClinicalBriefPrompts(
      snapshot,
      options.outputLocale,
      options.enforcedDisclaimer,
      { hasImages, hasDocuments }
    );
    const userParts = this.buildUserParts(userPrompt, attachments);
    const attemptTimeoutMs = attachments.length > 0 ? MULTIMODAL_TIMEOUT_MS : TEXT_ONLY_TIMEOUT_MS;

    let lastError: unknown;
    for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
      try {
        return await this.executeAttempt(
          systemPrompt,
          userParts,
          options.enforcedDisclaimer,
          options.signal,
          attemptTimeoutMs
        );
      } catch (error) {
        lastError = error;
        const canRetry =
          attempt < MAX_TRANSIENT_RETRIES && !options.signal.aborted && isTransientFailure(error);
        if (!canRetry) {
          throw error;
        }
        await delayWithAbort(this.retryDelayMs, options.signal);
      }
    }

    throw lastError;
  }
}
