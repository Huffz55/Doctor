import { describe, expect, it, vi } from 'vitest';
import {
  AttachmentValidationError,
  decryptAttachmentPayload,
  detectImageMimeFromMagicBytes,
  encryptAttachmentPayload,
  MAX_ATTACHMENT_BYTES,
  MAX_PDF_ATTACHMENT_BYTES,
  validateAttachmentBuffer,
} from '@/lib/media/image-validation';
import {
  computeFollowUpPresetDate,
  getBakuIsoDate,
  getBakuTomorrowIsoDate,
  isTomorrowInBaku,
} from '@/lib/scheduling/clinic-dates';
import { GeminiFlashAdapter } from '@/modules/ai-assist/adapters/gemini';
import { ClinicalBriefSchema } from '@/modules/ai-assist/types';
import {
  createClinicianSessionToken,
  CLINICIAN_SESSION_COOKIE,
} from '@/lib/auth/clinician-session';
import * as clinicianModule from '@/modules/clinician';
import { GET as getAttachmentRoute } from '@/app/api/clinician/attachments/[id]/route';

const TEST_KEY_RING = {
  activeKeyId: 'k1',
  keys: new Map([['k1', Buffer.alloc(32, 0x42)]]),
};

const MINIMAL_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n%%EOF\n',
  'utf8'
);

const MINIMAL_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082',
  'hex'
);

describe('PDF attachment validation & per-row AES-256-GCM encryption', () => {
  it('detects %PDF- magic bytes and assigns document angle label', () => {
    expect(detectImageMimeFromMagicBytes(MINIMAL_PDF_BUFFER)).toBe('application/pdf');

    const validated = validateAttachmentBuffer(MINIMAL_PDF_BUFFER, {
      declaredMime: 'application/pdf',
      angleLabel: 'overview',
    });

    expect(validated.mimeType).toBe('application/pdf');
    expect(validated.angleLabel).toBe('document');
    expect(validated.byteSize).toBe(MINIMAL_PDF_BUFFER.byteLength);
  });

  it('rejects spoofed PDF files lacking %PDF- header', () => {
    const fakePdf = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    expect(() => validateAttachmentBuffer(fakePdf, { declaredMime: 'application/pdf' })).toThrow(
      AttachmentValidationError
    );
  });

  it('allows PDFs up to 5 MB while keeping images capped at 3 MB', () => {
    const fourMbPdf = Buffer.concat([
      Buffer.from('%PDF-1.4\n', 'utf8'),
      Buffer.alloc(4 * 1024 * 1024),
    ]);
    const validatedPdf = validateAttachmentBuffer(fourMbPdf, {
      declaredMime: 'application/pdf',
    });
    expect(validatedPdf.mimeType).toBe('application/pdf');
    expect(validatedPdf.byteSize).toBe(fourMbPdf.byteLength);

    const oversizedPdf = Buffer.concat([
      Buffer.from('%PDF-1.4\n', 'utf8'),
      Buffer.alloc(MAX_PDF_ATTACHMENT_BYTES),
    ]);
    expect(() => validateAttachmentBuffer(oversizedPdf)).toThrowError(
      expect.objectContaining({ code: 'ATTACHMENT_TOO_LARGE' })
    );

    const oversizedPng = Buffer.concat([
      MINIMAL_PNG_BUFFER.subarray(0, 12),
      Buffer.alloc(MAX_ATTACHMENT_BYTES),
    ]);
    expect(() => validateAttachmentBuffer(oversizedPng)).toThrowError(
      expect.objectContaining({ code: 'ATTACHMENT_TOO_LARGE' })
    );
  });

  it('encrypts and decrypts PDF bytes with per-row AAD binding', () => {
    const attachmentId = '11111111-2222-4333-8444-555555555555';
    const envelope = encryptAttachmentPayload(MINIMAL_PDF_BUFFER, attachmentId, TEST_KEY_RING);
    expect(envelope).toMatch(/^v1:/);

    const decrypted = decryptAttachmentPayload(envelope, attachmentId, TEST_KEY_RING);
    expect(decrypted.equals(MINIMAL_PDF_BUFFER)).toBe(true);

    expect(() =>
      decryptAttachmentPayload(envelope, '99999999-2222-4333-8444-555555555555', TEST_KEY_RING)
    ).toThrow();
  });
});

describe('GET /api/clinician/attachments/[id] PDF sandbox headers & RBAC', () => {
  it('returns Content-Security-Policy: sandbox and attachment disposition for doctor', async () => {
    const { token: doctorToken } = createClinicianSessionToken({ role: 'doctor' });
    const spy = vi.spyOn(clinicianModule, 'getDecryptedClinicianAttachment').mockResolvedValueOnce({
      id: '11111111-2222-4333-8444-555555555555',
      mimeType: 'application/pdf',
      byteSize: MINIMAL_PDF_BUFFER.byteLength,
      angleLabel: 'document',
      bytes: MINIMAL_PDF_BUFFER,
    });

    try {
      const req = new Request(
        'http://localhost:3000/api/clinician/attachments/11111111-2222-4333-8444-555555555555',
        {
          headers: {
            cookie: `${CLINICIAN_SESSION_COOKIE}=${doctorToken}`,
          },
        }
      );
      const res = await getAttachmentRoute(req, {
        params: Promise.resolve({ id: '11111111-2222-4333-8444-555555555555' }),
      });

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('application/pdf');
      expect(res.headers.get('content-security-policy')).toBe('sandbox');
      expect(res.headers.get('content-disposition')).toBe(
        'attachment; filename="pasiyent-senedi.pdf"'
      );
      expect(res.headers.get('cache-control')).toBe('no-store, private');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    } finally {
      spy.mockRestore();
    }
  });

  it('blocks coordinator role with 403 Forbidden on PDF attachment endpoint', async () => {
    const { token: coordToken } = createClinicianSessionToken({ role: 'coordinator' });
    const req = new Request(
      'http://localhost:3000/api/clinician/attachments/11111111-2222-4333-8444-555555555555',
      {
        headers: {
          cookie: `${CLINICIAN_SESSION_COOKIE}=${coordToken}`,
        },
      }
    );
    const res = await getAttachmentRoute(req, {
      params: Promise.resolve({ id: '11111111-2222-4333-8444-555555555555' }),
    });

    expect(res.status).toBe(403);
  });
});

describe('Multimodal Gemini PDF inlineData and documentFindings parsing', () => {
  it('sends PDF as inlineData and parses documentFindings while remaining backward-compatible', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    const mockFetch: typeof fetch = async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      clinicalSummary:
                        'Pasiyentin qan analizi və şikayətləri əsasında dəmir çatışmazlığı və saç tökülməsi əlaqəsi qiymətləndirilməlidir.',
                      visualFindings: null,
                      abcdeAssessment: null,
                      imageQualityNote: null,
                      documentFindings:
                        'Ferritin 8 ng/mL normadan aşağıdır; vitamin D 16 ng/mL çatışmazlıq həddindədir.',
                      differentialConsiderations: [
                        {
                          condition: 'Telogen effluvium',
                          rationale: 'Aşağı ferritin və vitamin D fonunda diffuz saç tökülməsi.',
                          likelihoodBand: 'primary_consideration',
                        },
                      ],
                      redFlags: [],
                      suggestedFollowUpQuestions: [
                        'Saç tökülməsi son 3 ayda artıbmı?',
                        'Əlavə vitamin qəbul edirsinizmi?',
                      ],
                      mandatoryDisclaimer: 'Placeholder disclaimer text here.',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const adapter = new GeminiFlashAdapter({
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      fetcher: mockFetch,
      retryDelayMs: 0,
    });

    const enforced = 'Tibbi diaqnoz deyil; yalnız həkim üçün ilkin köməkçi xülasədir.';
    const brief = await adapter.generateClinicalBrief(
      {
        specialtySlug: 'trixologiya',
        ageBand: '30_44',
        chiefComplaintCategory: 'hair_loss',
        affectedAreas: ['scalp'],
        symptomDuration: '1_3_months',
        symptomSeverity: 6,
        symptomProgression: 'worsening',
        warningSigns: ['none'],
        allergies: [],
        currentMedications: [],
        priorTreatments: [],
        comorbidityFlags: ['none'],
        clinicalNotesScrubbed: 'Son analiz nəticələrimi əlavə etdim.',
      },
      {
        outputLocale: 'az',
        enforcedDisclaimer: enforced,
        signal: new AbortController().signal,
        images: [
          {
            mimeType: 'application/pdf',
            dataBase64: MINIMAL_PDF_BUFFER.toString('base64'),
            angleLabel: 'document',
          },
        ],
      }
    );

    expect(brief.documentFindings).toContain('Ferritin 8 ng/mL');
    expect(brief.mandatoryDisclaimer).toBe(enforced);

    const contents = (
      capturedBody as unknown as { contents: Array<{ parts: Array<Record<string, unknown>> }> }
    ).contents;
    const pdfPart = contents[0]?.parts.find(
      (p) => (p.inlineData as { mimeType?: string } | undefined)?.mimeType === 'application/pdf'
    );
    expect(pdfPart).toBeDefined();

    // Backward compatibility: legacy briefs without documentFindings still parse cleanly
    const legacyParsed = ClinicalBriefSchema.parse({
      clinicalSummary: 'Legacy clinical summary without documentFindings field present.',
      differentialConsiderations: [
        {
          condition: 'Seboreik dermatit',
          rationale: 'Baş dərisində qabıqlanma və yüngül qaşınma.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [],
      suggestedFollowUpQuestions: [
        'Şampun dəyişikliyi etmisinizmi?',
        'Qabıqlanma mövsümlə bağlı artırmı?',
      ],
      mandatoryDisclaimer: enforced,
    });
    expect(legacyParsed.documentFindings).toBeUndefined();
  });
});

describe('Asia/Baku tomorrow-filter and follow-up recall date preset helpers', () => {
  it('computes Asia/Baku today and tomorrow accurately across UTC midnight boundary', () => {
    // 2026-05-10 21:30 UTC is already 2026-05-11 01:30 in Asia/Baku (UTC+4)
    const lateUtc = new Date('2026-05-10T21:30:00Z');
    expect(getBakuIsoDate(lateUtc, 0)).toBe('2026-05-11');
    expect(getBakuTomorrowIsoDate(lateUtc)).toBe('2026-05-12');
    expect(isTomorrowInBaku('2026-05-12', lateUtc)).toBe(true);
    expect(isTomorrowInBaku('2026-05-11', lateUtc)).toBe(false);
  });

  it('computes 1, 3, and 6 month follow-up presets with end-of-month clamping', () => {
    // 2026-01-31 10:00 Baku (06:00 UTC)
    const jan31 = new Date('2026-01-31T06:00:00Z');
    expect(computeFollowUpPresetDate(1, jan31)).toBe('2026-02-28');
    expect(computeFollowUpPresetDate(3, jan31)).toBe('2026-04-30');
    expect(computeFollowUpPresetDate(6, jan31)).toBe('2026-07-31');
  });
});
