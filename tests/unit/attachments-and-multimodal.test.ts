import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createClinicianSessionToken } from '@/lib/auth/clinician-session';
import { createKeyRing } from '@/lib/crypto/aes-gcm';
import {
  AttachmentValidationError,
  decodeAndValidateBase64Attachment,
  decryptAttachmentPayload,
  detectImageMimeFromMagicBytes,
  encryptAttachmentPayload,
  MAX_ATTACHMENT_BYTES,
  validateAttachmentBuffer,
} from '@/lib/media/image-validation';
import { ClinicalBriefSchema, type AnonymizedClinicalSnapshot } from '@/modules/ai-assist';
import { GeminiFlashAdapter } from '@/modules/ai-assist/adapters/gemini';
import { getSiteConfig } from '@/modules/site-config';
import { GET as getClinicianAttachmentRoute } from '@/app/api/clinician/attachments/[id]/route';

const TEST_KEY_RING = createKeyRing({
  activeKeyId: 'k-test',
  activeKeyBase64: randomBytes(32).toString('base64'),
});

// Minimal valid image headers / payloads
const VALID_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cf000000020101e221bc330000000049454e44ae426082',
  'hex'
);
const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);
const VALID_WEBP_BYTES = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
  Buffer.from('VP8 ', 'ascii'),
]);

describe('Attachment Magic-Byte Validation & AES-256-GCM Encryption', () => {
  it('detects JPEG, PNG, and WebP strictly from magic bytes', () => {
    expect(detectImageMimeFromMagicBytes(VALID_JPEG_BYTES)).toBe('image/jpeg');
    expect(detectImageMimeFromMagicBytes(VALID_PNG_BYTES)).toBe('image/png');
    expect(detectImageMimeFromMagicBytes(VALID_WEBP_BYTES)).toBe('image/webp');
    expect(detectImageMimeFromMagicBytes(Buffer.from('<svg></svg>', 'utf8'))).toBeNull();
    expect(detectImageMimeFromMagicBytes(Buffer.from('<html>hi</html>', 'utf8'))).toBeNull();
  });

  it('rejects spoofed MIME types, mismatched signatures, empty buffers, and oversized files', () => {
    // Spoofed SVG pretending to be JPEG
    expect(() =>
      validateAttachmentBuffer(Buffer.from('<svg onload="alert(1)"></svg>', 'utf8'), {
        declaredMime: 'image/jpeg',
      })
    ).toThrow(AttachmentValidationError);

    // PNG bytes claiming JPEG
    expect(() => validateAttachmentBuffer(VALID_PNG_BYTES, { declaredMime: 'image/jpeg' })).toThrow(
      AttachmentValidationError
    );

    // Empty file
    expect(() => validateAttachmentBuffer(Buffer.alloc(0))).toThrow(AttachmentValidationError);

    // Oversized (> 3 MB)
    const oversized = Buffer.concat([VALID_JPEG_BYTES, Buffer.alloc(MAX_ATTACHMENT_BYTES + 16)]);
    expect(() => validateAttachmentBuffer(oversized, { declaredMime: 'image/jpeg' })).toThrow(
      /exceeds/i
    );
  });

  it('decodes base64 attachments with or without data URL prefix and verifies magic bytes', () => {
    const validated = decodeAndValidateBase64Attachment({
      dataBase64: `data:image/png;base64,${VALID_PNG_BYTES.toString('base64')}`,
      angleLabel: 'closeup',
    });
    expect(validated.mimeType).toBe('image/png');
    expect(validated.byteSize).toBe(VALID_PNG_BYTES.byteLength);
    expect(validated.angleLabel).toBe('closeup');
  });

  it('encrypts and decrypts binary attachment payloads with per-row AAD binding', () => {
    const attachmentId = randomUUID();
    const envelope = encryptAttachmentPayload(VALID_PNG_BYTES, attachmentId, TEST_KEY_RING);

    expect(envelope).toMatch(/^v1:k-test:/);
    expect(envelope).not.toContain(VALID_PNG_BYTES.toString('base64'));

    const decrypted = decryptAttachmentPayload(envelope, attachmentId, TEST_KEY_RING);
    expect(Buffer.compare(decrypted, VALID_PNG_BYTES)).toBe(0);

    // Swapping attachmentId (AAD tamper) must fail authentication
    const otherId = randomUUID();
    expect(() => decryptAttachmentPayload(envelope, otherId, TEST_KEY_RING)).toThrow();
  });
});

describe('Multimodal Gemini Clinical Visual Analysis', () => {
  const quickPhotoSnapshot: AnonymizedClinicalSnapshot = {
    specialtySlug: 'dermatologiya',
    intakeMode: 'quick_photo',
    photoCount: 1,
    ageBand: 'unspecified',
    chiefComplaintCategory: 'quick_photo_submission',
    affectedAreas: ['face'],
    symptomDuration: 'unspecified',
    symptomSeverity: 5,
    symptomProgression: 'unspecified',
    warningSigns: [],
    allergies: [],
    currentMedications: [],
    priorTreatments: [],
    comorbidityFlags: [],
    clinicalNotesScrubbed: 'Yanaqda tündləşmiş xal 2 həftədir böyüyür.',
  };

  it('sends decrypted inlineData parts alongside PII-stripped text and parses visual brief fields', async () => {
    const config = getSiteConfig();
    const expectedDisclaimer = config.disclaimers.clinicianAi.az;
    let capturedBody: Record<string, unknown> | null = null;

    const multimodalBrief = {
      clinicalSummary:
        'Pasiyentin təqdim etdiyi fotoda yanaq nahiyəsində piqmentli törəmə görünür; dermatoskopiya ilə yaxından qiymətləndirmə tövsiyə olunur.',
      visualFindings:
        'Tək, tünd qəhvəyi rəngli, kənarları qismən qeyri-bərabər piqmentli ocaq izlənilir; ətraf dəridə kəskin eritema yoxdur.',
      abcdeAssessment:
        'Asimmetriya və kənar düzənsizliyi ehtimalı mövcuddur; dəqiq diametr və piqment şəbəkəsi üçün dermatoskopiya zəruridir.',
      imageQualityNote:
        'Foto işıqlandırması orta səviyyədədir; yekun qiymətləndirmə üçün klinik dermatoskopiya tələb olunur.',
      differentialConsiderations: [
        {
          condition: 'Atipik melanositik nevus',
          rationale: 'Piqmentli törəmədə son dəyişiklik və kənar qeyri-bərabərliyi.',
          likelihoodBand: 'primary_consideration',
        },
        {
          condition: 'Seboreyalı keratoz',
          rationale: 'Klinik müayinədə səth relyefi ilə ayırd edilməlidir.',
          likelihoodBand: 'secondary_consideration',
        },
      ],
      redFlags: [
        {
          finding: 'Piqmentli törəmədə böyümə və forma dəyişikliyi',
          urgency: 'priority_review',
          reason: 'Klinik dermatoskopiya ilə erkən yoxlama vacibdir.',
        },
      ],
      suggestedFollowUpQuestions: [
        'Törəmədə qanama, qaşınma və ya qabıqlanma müşahidə olunubmu?',
        'Ailədə dəri xərçəngi və ya atipik xal tarixçəsi varmı?',
      ],
      mandatoryDisclaimer: 'Ignored override',
    };

    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(multimodalBrief) }] } }],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const adapter = new GeminiFlashAdapter({
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      fetcher: mockFetch,
    });

    const brief = await adapter.generateClinicalBrief(quickPhotoSnapshot, {
      outputLocale: 'az',
      enforcedDisclaimer: expectedDisclaimer,
      signal: new AbortController().signal,
      images: [
        {
          mimeType: 'image/png',
          dataBase64: VALID_PNG_BYTES.toString('base64'),
          angleLabel: 'closeup',
        },
      ],
    });

    // Verify Gemini request carried inlineData part with exact MIME + base64
    expect(capturedBody).not.toBeNull();
    const contents = (capturedBody as unknown as { contents: Array<{ parts: unknown[] }> })
      .contents;
    const parts = contents[0]?.parts ?? [];
    const inlinePart = parts.find(
      (p) => typeof p === 'object' && p !== null && 'inlineData' in p
    ) as { inlineData: { mimeType: string; data: string } } | undefined;

    expect(inlinePart).toBeDefined();
    expect(inlinePart?.inlineData.mimeType).toBe('image/png');
    expect(inlinePart?.inlineData.data).toBe(VALID_PNG_BYTES.toString('base64'));

    // Verify parsed output fields + enforced disclaimer
    expect(brief.visualFindings).toContain('piqmentli');
    expect(brief.abcdeAssessment).toContain('Asimmetriya');
    expect(brief.imageQualityNote).toContain('dermatoskopiya');
    expect(brief.mandatoryDisclaimer).toBe(expectedDisclaimer);
    expect(brief.redFlags).toHaveLength(1);
  });

  it('retries once on a transient first failure and succeeds on the second attempt', async () => {
    const config = getSiteConfig();
    const expectedDisclaimer = config.disclaimers.clinicianAi.az;
    const retrySuccessBrief = {
      clinicalSummary:
        'Pasiyentin təqdim etdiyi fotoda yanaq nahiyəsində piqmentli ocaq izlənilir; əyani dermatoskopiya ilə qiymətləndirmə tövsiyə olunur.',
      visualFindings:
        'Tək, tünd qəhvəyi rəngli piqmentli törəmə izlənilir; ətraf dəridə kəskin iltihab əlaməti görünmür.',
      abcdeAssessment:
        'Kənar düzənsizliyi və rəng paylanması üçün klinik dermatoskopiya zəruridir.',
      imageQualityNote:
        'Foto işıqlandırması qənaətbəxşdir; yekun qiymətləndirmə üçün əyani baxış tələb olunur.',
      differentialConsiderations: [
        {
          condition: 'Atipik melanositik nevus',
          rationale: 'Son həftələrdə böyümə və tündləşmə tarixçəsi.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [],
      suggestedFollowUpQuestions: [
        'Törəmədə qanama, qaşınma və ya qabıqlanma müşahidə olunubmu?',
        'Ailədə dəri xərçəngi və ya atipik xal tarixçəsi varmı?',
      ],
      mandatoryDisclaimer: 'Ignored override',
    };

    let attempt = 0;
    const mockFetch = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response('Service Unavailable', { status: 503 });
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(retrySuccessBrief) }] } }],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const adapter = new GeminiFlashAdapter({
      apiKey: 'test-key',
      model: 'gemini-3.5-flash-lite',
      fetcher: mockFetch,
      retryDelayMs: 10,
    });

    const brief = await adapter.generateClinicalBrief(quickPhotoSnapshot, {
      outputLocale: 'az',
      enforcedDisclaimer: expectedDisclaimer,
      signal: new AbortController().signal,
      images: [
        {
          mimeType: 'image/png',
          dataBase64: VALID_PNG_BYTES.toString('base64'),
          angleLabel: 'closeup',
        },
      ],
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(brief.clinicalSummary).toContain('piqmentli ocaq');
    expect(brief.visualFindings).toContain('tünd qəhvəyi');
    expect(brief.mandatoryDisclaimer).toBe(expectedDisclaimer);
  });

  it('remains backward-compatible with legacy text-only briefs omitting visual fields', () => {
    const legacyBrief = {
      clinicalSummary:
        'Pasiyentdə son 3 həftədə üzdə qızartı və yanma qeyd olunur; əlavə foto təqdim edilməyib.',
      differentialConsiderations: [
        {
          condition: 'Rozasea',
          rationale: 'Mərkəzi üzdə davamlı qızartı.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [],
      suggestedFollowUpQuestions: [
        'İsti içkilər qızartını artırırmı?',
        'Əvvəl kortikosteroid krem istifadə olunubmu?',
      ],
      mandatoryDisclaimer: 'Tibbi diaqnoz deyil; yalnız həkimin ilkin qiymətləndirmə dəstəyidir.',
    };

    const parsed = ClinicalBriefSchema.parse(legacyBrief);
    expect(parsed.visualFindings).toBeUndefined();
    expect(parsed.abcdeAssessment).toBeUndefined();
    expect(parsed.imageQualityNote).toBeUndefined();
  });
});

describe('Clinician Attachments Endpoint Authorization Gate', () => {
  it('rejects unauthenticated requests with 401 and strict no-store/noindex headers', async () => {
    const id = randomUUID();
    const request = new Request(`http://localhost:3000/api/clinician/attachments/${id}`, {
      method: 'GET',
    });

    const response = await getClinicianAttachmentRoute(request, {
      params: Promise.resolve({ id }),
    });

    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
  });

  it('rejects malformed attachment IDs with 400 when authenticated', async () => {
    const { token } = createClinicianSessionToken({
      hmacSecret: process.env.CLINIC_HMAC_SECRET || '0123456789abcdef0123456789abcdef',
    });
    const request = new Request('http://localhost:3000/api/clinician/attachments/not-a-uuid', {
      method: 'GET',
      headers: {
        cookie: `clinic_session=${token}`,
      },
    });

    const response = await getClinicianAttachmentRoute(request, {
      params: Promise.resolve({ id: 'not-a-uuid' }),
    });

    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toContain('no-store');
  });
});
