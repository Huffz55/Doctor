import { z } from 'zod';
import { getServerEnv } from '@/lib/env';
import { classifyHttpFailure } from './adapters/shared';
import { AiProviderError } from './types';

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

const DEFAULT_TRANSLATION_MODEL = 'gemini-3.5-flash-lite';

export const TranslateArticleInputSchema = z.object({
  titleAz: z.string().trim().min(3, 'Başlıq ən azı 3 simvol olmalıdır').max(200),
  excerptAz: z.string().trim().min(10, 'Qısa xülasə ən azı 10 simvol olmalıdır').max(600),
  bodyMarkdownAz: z.string().trim().min(20, 'Məqalə mətni ən azı 20 simvol olmalıdır').max(40000),
});

export type TranslateArticleInput = z.infer<typeof TranslateArticleInputSchema>;

const LocalizedArticleDraftSchema = z.object({
  title: z.string().trim().min(3).max(260),
  excerpt: z.string().trim().min(10).max(900),
  bodyMarkdown: z.string().trim().min(20).max(48000),
});

export const TranslatedArticleOutputSchema = z.object({
  ru: LocalizedArticleDraftSchema,
  en: LocalizedArticleDraftSchema,
});

export type TranslatedArticleOutput = z.infer<typeof TranslatedArticleOutputSchema>;

const ARTICLE_TRANSLATION_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    ru: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        excerpt: { type: 'STRING' },
        bodyMarkdown: { type: 'STRING' },
      },
      required: ['title', 'excerpt', 'bodyMarkdown'],
    },
    en: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        excerpt: { type: 'STRING' },
        bodyMarkdown: { type: 'STRING' },
      },
      required: ['title', 'excerpt', 'bodyMarkdown'],
    },
  },
  required: ['ru', 'en'],
} as const;

interface GeminiCandidatePart {
  text?: string;
  thought?: boolean;
}

export interface TranslateArticleOptions {
  apiKey?: string;
  model?: string;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}

export function parseTranslatedArticleJson(rawText: string): TranslatedArticleOutput {
  const cleaned = stripCodeFences(rawText);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new AiProviderError(
      'INVALID_JSON',
      'Model returned invalid JSON for article translation'
    );
  }

  const validated = TranslatedArticleOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      'INVALID_JSON',
      `Translated article failed schema validation: ${validated.error.issues[0]?.message ?? 'unknown'}`
    );
  }

  return validated.data;
}

async function callGeminiTranslationEndpoint(params: {
  model: string;
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  fetcher: typeof fetch;
  signal: AbortSignal;
}): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;

  return params.fetcher(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': params.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: params.systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
        responseSchema: ARTICLE_TRANSLATION_RESPONSE_SCHEMA,
      },
    }),
    signal: params.signal,
  });
}

export async function translateArticleFromAz(
  input: TranslateArticleInput,
  opts: TranslateArticleOptions = {}
): Promise<TranslatedArticleOutput> {
  const env = opts.apiKey === undefined || opts.model === undefined ? getServerEnv() : null;
  const apiKey = (opts.apiKey ?? env?.GEMINI_API_KEY ?? '').trim();
  const model =
    (opts.model ?? env?.GEMINI_MODEL ?? DEFAULT_TRANSLATION_MODEL).trim() ||
    DEFAULT_TRANSLATION_MODEL;
  const fetcher = opts.fetcher ?? fetch;

  if (!apiKey) {
    throw new AiProviderError('CONFIG_MISSING', 'Gemini translation key is not configured');
  }

  const systemPrompt = [
    'You are a senior clinical medical translator specializing in dermatology, trichology, venereology, dermatosurgery, and laser dermatology.',
    'Translate the Azerbaijani (AZ) patient-education article into natural, accurate, calm Russian (RU) and English (EN).',
    'Preserve all headings (###), bullet points (-), and emphasis (**...**) accurately without inventing new medical claims, dosages, or guarantees.',
    'Return ONLY valid JSON matching the required schema with keys "ru" and "en", each containing "title", "excerpt", and "bodyMarkdown".',
  ].join('\n');

  const userPrompt = JSON.stringify(
    {
      sourceLocale: 'az',
      title: input.titleAz,
      excerpt: input.excerptAz,
      bodyMarkdown: input.bodyMarkdownAz,
    },
    null,
    2
  );

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);
  const signal = opts.signal ?? controller.signal;

  try {
    let response = await callGeminiTranslationEndpoint({
      model,
      apiKey,
      systemPrompt,
      userPrompt,
      fetcher,
      signal,
    });

    if (response.status === 404 && model !== DEFAULT_TRANSLATION_MODEL) {
      response = await callGeminiTranslationEndpoint({
        model: DEFAULT_TRANSLATION_MODEL,
        apiKey,
        systemPrompt,
        userPrompt,
        fetcher,
        signal,
      });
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
      throw new AiProviderError('INVALID_JSON', 'Gemini returned empty translation output');
    }

    return parseTranslatedArticleJson(text);
  } catch (error) {
    if (error instanceof AiProviderError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AiProviderError('TIMEOUT', 'Translation request timed out');
    }
    throw new AiProviderError('PROVIDER_ERROR', 'Translation service could not be reached');
  } finally {
    clearTimeout(timeoutId);
  }
}
