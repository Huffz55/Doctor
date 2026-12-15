import { describe, expect, it, vi } from 'vitest';
import {
  assertNoPiiInPayload,
  PiiGuardError,
  stripPiiForClinicalAnalysis,
} from '@/modules/ai-assist/pii-stripper';
import {
  ClinicalBriefSchema,
  resolveAiProviderAdapter,
  type AIProviderAdapter,
  type AnonymizedClinicalSnapshot,
} from '@/modules/ai-assist';
import { buildClinicalBriefPrompts } from '@/modules/ai-assist/prompts';
import { GeminiFlashAdapter } from '@/modules/ai-assist/adapters/gemini';
import { GroqAdapter } from '@/modules/ai-assist/adapters/groq';
import { OllamaAdapter } from '@/modules/ai-assist/adapters/ollama';
import { getSiteConfig } from '@/modules/site-config';

const SAMPLE_BRIEF_JSON = {
  clinicalSummary:
    '30-44 yaş aralığında pasiyentdə son 3 ayda üzdə qızartı və yanma hissi artmışdır; tipik rozasea əlamətləri müşahidə olunur.',
  differentialConsiderations: [
    {
      condition: 'Rozasea (eritematoteleangiektatik forma)',
      rationale: 'Mərkəzi üzdə davamlı qızartı və istiliklə artan simptomlar.',
      likelihoodBand: 'primary_consideration',
    },
    {
      condition: 'Seboreyalı dermatit',
      rationale: 'Qabıqlanma və qaşınma komponentini inkar etmək lazımdır.',
      likelihoodBand: 'secondary_consideration',
    },
  ],
  redFlags: [
    {
      finding: 'Gözlərdə yanma və qızartı riski (okulyar rozasea)',
      urgency: 'priority_review',
      reason: 'Müayinədə göz simptomları yoxlanmalıdır.',
    },
  ],
  suggestedFollowUpQuestions: [
    'Qızartı isti içkilər və ya günəş sonrası kəskinləşirmi?',
    'Əvvəllər yerli kortikosteroid krem istifadə etmisinizmi?',
  ],
  mandatoryDisclaimer: 'Model tried to alter disclaimer',
};

describe('Mandatory PII Stripping Layer & Pre-Egress Guard', () => {
  it('constructs an allowlisted clinical snapshot and scrubs embedded phones, emails, handles, and known names from free-text notes', () => {
    const rawAnswers = {
      // Identity fields that must be structurally dropped
      patientName: 'Aysel Məmmədova',
      patientPhone: '+994 77 712 22 71',
      email: 'aysel@example.com',
      dob: '1993-05-14',
      // Allowlisted clinical fields
      specialtySlug: 'dermatologiya',
      ageBand: '30_44',
      sexAtBirth: 'female',
      chiefComplaintCategory: 'rash_itching',
      affectedAreas: ['face'],
      symptomDuration: '1_6_months',
      symptomSeverity: 6,
      symptomProgression: 'worsening',
      warningSigns: ['none'],
      allergies: ['Penicillin — call me at 050-123-45-67'],
      currentMedications: ['Cetirizine 10mg'],
      priorTreatments: ['Hydrocortisone cream'],
      comorbidityFlags: ['none'],
      clinicalNotes:
        'Salam, adım Aysel Məmmədova. Zəng üçün +994 77 712 22 71 və ya aysel.m@mail.az yazın, instagram @aysel_baku. Üzdə 3 aydır qızartı var.',
    };

    const snapshot = stripPiiForClinicalAnalysis(rawAnswers, {
      patientName: 'Aysel Məmmədova',
      patientPhone: '+994777122271',
    });

    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain('Aysel');
    expect(serialized).not.toContain('Məmmədova');
    expect(serialized).not.toContain('712');
    expect(serialized).not.toContain('050-123-45-67');
    expect(serialized).not.toContain('aysel.m@mail.az');
    expect(serialized).not.toContain('@aysel_baku');
    expect(serialized).not.toContain('1993-05-14');

    // Clinical signal must remain intact
    expect(snapshot.ageBand).toBe('30_44');
    expect(snapshot.symptomSeverity).toBe(6);
    expect(snapshot.clinicalNotesScrubbed).toContain('qızartı');
    expect(snapshot.currentMedications).toContain('Cetirizine 10mg');

    // Scrubbed snapshot passes the pre-egress guard cleanly
    expect(() =>
      assertNoPiiInPayload(serialized, {
        patientName: 'Aysel Məmmədova',
        patientPhone: '+994777122271',
      })
    ).not.toThrow();
  });

  it('aborts with PII_GUARD_ABORT if any patient email, phone, or name survives in outbound payload', () => {
    expect(() => assertNoPiiInPayload('Patient email is leaked@clinic.az in prompt')).toThrow(
      PiiGuardError
    );

    expect(() => assertNoPiiInPayload('Call patient on +994 55 888 99 00 urgently')).toThrow(
      PiiGuardError
    );

    expect(() =>
      assertNoPiiInPayload('Notes mention Kamran specifically', {
        patientName: 'Kamran Əliyev',
      })
    ).toThrow(PiiGuardError);
  });

  it('preserves not_specified demographics without fabricating 30_44, 1_4_weeks, stable, or severity 5 and instructs AI never to guess them', () => {
    const snapshot = stripPiiForClinicalAnalysis({
      specialtySlug: 'dermatologiya',
      intakeMode: 'quick_photo',
      photoCount: 1,
      clinicalNotes: 'Yanaqda sızanaqlar var.',
    });

    expect(snapshot.ageBand).toBe('not_specified');
    expect(snapshot.symptomDuration).toBe('not_specified');
    expect(snapshot.symptomProgression).toBe('not_specified');
    expect(snapshot.symptomSeverity).toBeNull();
    expect(JSON.stringify(snapshot)).not.toMatch(/30_44|1_4_weeks|stable/);

    const { systemPrompt } = buildClinicalBriefPrompts(snapshot, 'az', 'Tibbi diaqnoz deyil.', {
      hasImages: true,
    });
    expect(systemPrompt).toContain('not_specified');
    expect(systemPrompt).toMatch(/NEVER guess, assume, fabricate/i);
  });
});

describe('Provider-Agnostic AI Adapters & Fallback Rules', () => {
  const sampleSnapshot: AnonymizedClinicalSnapshot = {
    specialtySlug: 'dermatologiya',
    ageBand: '30_44',
    sexAtBirth: 'female',
    chiefComplaintCategory: 'rash_itching',
    affectedAreas: ['face'],
    symptomDuration: '1_6_months',
    symptomSeverity: 6,
    symptomProgression: 'worsening',
    warningSigns: ['none'],
    allergies: [],
    currentMedications: [],
    priorTreatments: [],
    comorbidityFlags: ['none'],
    clinicalNotesScrubbed: 'Üzdə 3 aydır qızartı və yanma hissi var.',
  };

  it('auto-degrades from gemini to disabled when GEMINI_API_KEY is empty', () => {
    const adapter = resolveAiProviderAdapter(
      {
        AI_PROVIDER: 'gemini',
        GEMINI_API_KEY: '',
        GEMINI_MODEL: 'gemini-2.5-flash',
        GROQ_API_KEY: '',
        GROQ_MODEL: 'llama-3.3-70b-versatile',
        OLLAMA_BASE_URL: 'http://localhost:11434',
        OLLAMA_MODEL: 'medgemma:4b',
      },
      getSiteConfig({ ENABLE_AI_ASSIST: 'true' })
    );
    expect(adapter.provider).toBe('disabled');
  });

  it('selects disabled when ENABLE_AI_ASSIST feature flag is false even if API keys exist', () => {
    const adapter = resolveAiProviderAdapter(
      {
        AI_PROVIDER: 'gemini',
        GEMINI_API_KEY: 'valid-key',
        GEMINI_MODEL: 'gemini-2.5-flash',
        GROQ_API_KEY: '',
        GROQ_MODEL: 'llama-3.3-70b-versatile',
        OLLAMA_BASE_URL: 'http://localhost:11434',
        OLLAMA_MODEL: 'medgemma:4b',
      },
      getSiteConfig({ ENABLE_AI_ASSIST: 'false' })
    );
    expect(adapter.provider).toBe('disabled');
  });

  it('parses structured JSON briefs across Gemini, Groq, and Ollama adapters and enforces Azerbaijani disclaimer', async () => {
    const config = getSiteConfig();
    const expectedDisclaimer = config.disclaimers.clinicianAi.az;

    const geminiFetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(SAMPLE_BRIEF_JSON) }] } }],
          }),
          { status: 200 }
        )
    ) as unknown as typeof fetch;

    const groqFetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify(SAMPLE_BRIEF_JSON) } }],
          }),
          { status: 200 }
        )
    ) as unknown as typeof fetch;

    const ollamaFetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            message: { content: JSON.stringify(SAMPLE_BRIEF_JSON) },
          }),
          { status: 200 }
        )
    ) as unknown as typeof fetch;

    const adapters: AIProviderAdapter[] = [
      new GeminiFlashAdapter({ apiKey: 'test', model: 'gemini-2.5-flash', fetcher: geminiFetcher }),
      new GroqAdapter({ apiKey: 'test', model: 'llama-3.3-70b-versatile', fetcher: groqFetcher }),
      new OllamaAdapter({
        baseUrl: 'http://localhost:11434',
        model: 'medgemma:4b',
        fetcher: ollamaFetcher,
      }),
    ];

    for (const adapter of adapters) {
      const controller = new AbortController();
      const brief = await adapter.generateClinicalBrief(sampleSnapshot, {
        outputLocale: 'az',
        enforcedDisclaimer: expectedDisclaimer,
        signal: controller.signal,
      });

      expect(ClinicalBriefSchema.safeParse(brief).success).toBe(true);
      // Enforced disclaimer must always overwrite any model-supplied disclaimer
      expect(brief.mandatoryDisclaimer).toBe(expectedDisclaimer);
      expect(brief.redFlags).toHaveLength(1);
    }
  });

  it('falls back to gemini-3.5-flash-lite on HTTP 404 and skips thought parts in Gemini response', async () => {
    const config = getSiteConfig();
    const expectedDisclaimer = config.disclaimers.clinicianAi.az;
    const requestedUrls: string[] = [];

    const fallbackFetcher = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);
      if (url.includes('gemini-2.5-flash')) {
        return new Response(JSON.stringify({ error: { code: 404, status: 'NOT_FOUND' } }), {
          status: 404,
        });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: 'Internal reasoning text that is not JSON' },
                  { text: JSON.stringify(SAMPLE_BRIEF_JSON) },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const adapter = new GeminiFlashAdapter({
      apiKey: 'test',
      model: 'gemini-2.5-flash',
      fetcher: fallbackFetcher,
    });
    const controller = new AbortController();
    const brief = await adapter.generateClinicalBrief(sampleSnapshot, {
      outputLocale: 'az',
      enforcedDisclaimer: expectedDisclaimer,
      signal: controller.signal,
    });

    expect(requestedUrls).toHaveLength(2);
    expect(requestedUrls[0]).toContain('gemini-2.5-flash');
    expect(requestedUrls[1]).toContain('gemini-3.5-flash-lite');
    expect(ClinicalBriefSchema.safeParse(brief).success).toBe(true);
    expect(brief.mandatoryDisclaimer).toBe(expectedDisclaimer);
  });

  it('blocks unsafe Ollama metadata SSRF hosts', () => {
    expect(
      () =>
        new OllamaAdapter({
          baseUrl: 'http://169.254.169.254:11434',
          model: 'medgemma:4b',
        })
    ).toThrow(/Unsafe OLLAMA_BASE_URL/);
  });
});
