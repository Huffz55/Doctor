import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';

const scheduledAfterCallbacks: Array<() => void | Promise<void>> = [];
vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return {
    ...actual,
    after: (cb: () => void | Promise<void>) => {
      scheduledAfterCallbacks.push(cb);
    },
  };
});

import { buildFieldAad, decryptField } from '@/lib/crypto/aes-gcm';
import { getDb } from '@/lib/db/client';
import { aiAssessments, appointmentRequests, intakeSubmissions } from '@/lib/db/schema';
import { seedPilotClinic } from '@/lib/db/seed';
import {
  processIntakeAssessmentAsync,
  type AIProviderAdapter,
  type ClinicalBrief,
} from '@/modules/ai-assist';
import {
  getIntakeSchema,
  IntakeError,
  submitPreVisitIntake,
  validateIntakeLinkToken,
} from '@/modules/intake';
import { createAppointmentRequest, getSchedulingOptions } from '@/modules/scheduling';
import { getSiteConfig } from '@/modules/site-config';
import { POST as postIntake } from '@/app/api/intake/route';

function nextMonday(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const cleanupIntakeIds: string[] = [];
const cleanupRefCodes: string[] = [];

afterEach(async () => {
  const db = getDb();
  while (cleanupIntakeIds.length > 0) {
    const id = cleanupIntakeIds.pop()!;
    await db.delete(intakeSubmissions).where(eq(intakeSubmissions.id, id));
  }
  while (cleanupRefCodes.length > 0) {
    const ref = cleanupRefCodes.pop()!;
    await db.delete(appointmentRequests).where(eq(appointmentRequests.referenceCode, ref));
  }
  await db.execute(sql`DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'intake:%'`);
});

const VALID_CLINICAL_ANSWERS = {
  ageBand: '30_44',
  sexAtBirth: 'female',
  chiefComplaintCategory: 'rash_itching',
  affectedAreas: ['face'],
  symptomDuration: '1_6_months',
  symptomSeverity: 7,
  symptomProgression: 'worsening',
  warningSigns: ['none'],
  allergies: ['None'],
  currentMedications: ['None'],
  priorTreatments: ['Emollient cream'],
  comorbidityFlags: ['none'],
  clinicalNotes: 'Üzdə 2 aydır qızartı və quruluq var.',
};

describe('intake & async clinician-only ai-assist pipeline', () => {
  it('loads branch JSON intake schema (dermatology-v1) cleanly', () => {
    const schema = getIntakeSchema('dermatologiya');
    expect(schema.version).toBe('dermatology-v1');
    expect(schema.steps.length).toBeGreaterThanOrEqual(3);
  });

  it('links post-booking intake via single-use token, blocks replay/forgery, and never returns AI output to patient', async () => {
    const db = getDb();
    await seedPilotClinic(db);
    const config = getSiteConfig();
    const schedOptions = await getSchedulingOptions('az', { db });

    // Step 1: Book appointment
    const booking = await createAppointmentRequest(
      {
        patientName: 'Leyla Qasımova',
        patientPhone: '070 444 55 66',
        consultationType: 'in_clinic',
        locationId: schedOptions.primaryLocation!.id,
        preferredDate: nextMonday(),
        preferredTimeWindow: 'midday',
        locale: 'az',
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.41' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupRefCodes.push(booking.referenceCode);

    // Token validates without leaking PII
    const linkedSummary = await validateIntakeLinkToken(booking.intakeLinkToken, { db });
    expect(linkedSummary).not.toBeNull();
    expect(linkedSummary!.referenceCode).toBe(booking.referenceCode);
    expect(JSON.stringify(linkedSummary)).not.toContain('Leyla');
    expect(JSON.stringify(linkedSummary)).not.toContain('444');

    // Step 2: Submit optional intake using single-use token
    const submission = await submitPreVisitIntake(
      {
        source: 'post_booking',
        intakeLinkToken: booking.intakeLinkToken,
        specialtySlug: 'dermatologiya',
        locale: 'ru',
        consentAccepted: true,
        consentVersion: config.consent.currentVersion,
        answers: VALID_CLINICAL_ANSWERS,
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.42' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupIntakeIds.push(submission.publicResponse.intakeId);

    // Patient response MUST NEVER contain clinical brief / AI output
    expect(submission.publicResponse).toEqual({
      intakeId: submission.publicResponse.intakeId,
      status: 'received',
    });
    expect(JSON.stringify(submission.publicResponse)).not.toContain('differential');
    expect(JSON.stringify(submission.publicResponse)).not.toContain('clinicalSummary');

    // Token replay MUST fail atomically
    await expect(
      submitPreVisitIntake(
        {
          source: 'post_booking',
          intakeLinkToken: booking.intakeLinkToken,
          specialtySlug: 'dermatologiya',
          locale: 'az',
          consentAccepted: true,
          consentVersion: config.consent.currentVersion,
          answers: VALID_CLINICAL_ANSWERS,
          turnstileToken: 'ok',
        },
        { clientIp: '198.51.100.43' },
        { db, verifyTurnstile: async () => ({ ok: true }) }
      )
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_LINK', statusCode: 400 });

    // Forged token fails with the exact same non-leaking error
    await expect(
      submitPreVisitIntake(
        {
          source: 'post_booking',
          intakeLinkToken: 'forged-token-that-never-existed-123456',
          specialtySlug: 'dermatologiya',
          locale: 'az',
          consentAccepted: true,
          consentVersion: config.consent.currentVersion,
          answers: VALID_CLINICAL_ANSWERS,
          turnstileToken: 'ok',
        },
        { clientIp: '198.51.100.44' },
        { db, verifyTurnstile: async () => ({ ok: true }) }
      )
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_LINK', statusCode: 400 });

    // Execute async clinician AI job (mock provider returning AZ brief even though patient submitted in RU)
    const mockBrief: ClinicalBrief = {
      clinicalSummary:
        'Pasiyentdə üz nahiyəsində 2 aydır davam edən qızartı və quruluq qeyd olunur.',
      differentialConsiderations: [
        {
          condition: 'Rozasea',
          rationale: 'Üzdə xroniki qızartı və artan həssaslıq.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [
        {
          finding: 'Sürətlə pisləşən iltihab',
          urgency: 'priority_review',
          reason: 'Müayinədə kəskin kontakt dermatit inkar edilməlidir.',
        },
      ],
      suggestedFollowUpQuestions: [
        'İstifadə etdiyiniz yeni kosmetik vasitə varmı?',
        'Qızartı isti mühitdə güclənirmi?',
      ],
      mandatoryDisclaimer: config.disclaimers.clinicianAi.az,
    };

    const mockAdapter: AIProviderAdapter = {
      provider: 'gemini',
      modelName: 'gemini-2.5-flash',
      generateClinicalBrief: vi.fn(async (snapshot, opts) => {
        expect(opts.outputLocale).toBe('az');
        expect(JSON.stringify(snapshot)).not.toContain('Leyla');
        return mockBrief;
      }),
    };

    await processIntakeAssessmentAsync(
      submission.asyncJob.intakeSubmissionId,
      submission.asyncJob.snapshot,
      submission.asyncJob.knownPii,
      { db, adapter: mockAdapter, config }
    );

    // Verify encrypted clinician brief in ai_assessments
    const [aiRow] = await db
      .select()
      .from(aiAssessments)
      .where(eq(aiAssessments.intakeSubmissionId, submission.publicResponse.intakeId));

    expect(aiRow).toBeDefined();
    expect(aiRow!.status).toBe('completed');
    expect(aiRow!.outputLocale).toBe('az');
    expect(aiRow!.redFlagCount).toBe(1);
    expect(aiRow!.briefEnc).toBeTruthy();
    expect(aiRow!.briefEnc).not.toContain('Rozasea');

    const decryptedBrief = JSON.parse(
      decryptField(aiRow!.briefEnc!, buildFieldAad('ai_assessments', aiRow!.id, 'brief_enc'))
    ) as ClinicalBrief;
    expect(decryptedBrief.mandatoryDisclaimer).toBe(config.disclaimers.clinicianAi.az);
    expect(decryptedBrief.differentialConsiderations[0]?.condition).toBe('Rozasea');
  });

  it('accepts standalone /intake with unknown referenceCodeProvided without enumeration error and encrypts PII', async () => {
    const db = getDb();
    const config = getSiteConfig();

    // Non-existent reference code MUST be accepted safely (zero enumeration!)
    const submission = await submitPreVisitIntake(
      {
        source: 'standalone',
        specialtySlug: 'trixologiya',
        locale: 'az',
        patientName: 'Rəşad Nəsirov',
        patientPhone: '(055) 321 98 76',
        referenceCodeProvided: 'PRV-999999',
        consentAccepted: true,
        consentVersion: config.consent.currentVersion,
        answers: VALID_CLINICAL_ANSWERS,
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.51' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupIntakeIds.push(submission.publicResponse.intakeId);

    const [row] = await db
      .select()
      .from(intakeSubmissions)
      .where(eq(intakeSubmissions.id, submission.publicResponse.intakeId));

    expect(row).toBeDefined();
    expect(row!.appointmentRequestId).toBeNull();
    expect(row!.referenceCodeProvided).toBe('PRV-999999');
    expect(row!.patientNameEnc).not.toContain('Rəşad');
    expect(row!.answersEnc).not.toContain('qızartı');

    // Simulate AI provider timeout/429 failure -> must record failed state gracefully without throwing
    const failingAdapter: AIProviderAdapter = {
      provider: 'groq',
      modelName: 'llama-3.3-70b-versatile',
      generateClinicalBrief: async () => {
        const err = new Error('Provider rate limited');
        (err as Error & { code?: string }).code = 'RATE_LIMITED';
        throw err;
      },
    };

    await processIntakeAssessmentAsync(
      submission.asyncJob.intakeSubmissionId,
      submission.asyncJob.snapshot,
      submission.asyncJob.knownPii,
      { db, adapter: failingAdapter, config }
    );

    const [aiRow] = await db
      .select()
      .from(aiAssessments)
      .where(eq(aiAssessments.intakeSubmissionId, submission.publicResponse.intakeId));

    expect(aiRow?.status).toBe('failed');
    expect(aiRow?.errorCode).toBe('RATE_LIMITED');
  });

  it('rejects intake submissions missing explicit versioned consent', async () => {
    const db = getDb();
    await expect(
      submitPreVisitIntake(
        {
          source: 'standalone',
          specialtySlug: 'dermatologiya',
          locale: 'az',
          patientName: 'Test User',
          patientPhone: '0501112233',
          consentAccepted: false,
          consentVersion: '2026-12-v1',
          answers: VALID_CLINICAL_ANSWERS,
          turnstileToken: 'ok',
        },
        { clientIp: '198.51.100.60' },
        { db, verifyTurnstile: async () => ({ ok: true }) }
      )
    ).rejects.toBeInstanceOf(IntakeError);
  });

  it('POST /api/intake returns 201 immediately via after() with zero AI fields and rejects cross-origin (403)', async () => {
    const crossOrigin = new Request('http://localhost:3000/api/intake', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://evil.example',
        host: 'localhost:3000',
      },
      body: JSON.stringify({}),
    });
    const forbiddenRes = await postIntake(crossOrigin);
    expect(forbiddenRes.status).toBe(403);

    // Enable dev bypass strictly for this test route call
    const prevBypass = process.env.TURNSTILE_BYPASS_DEV;
    process.env.TURNSTILE_BYPASS_DEV = 'true';
    scheduledAfterCallbacks.length = 0;

    try {
      const { resetServerEnvCache } = await import('@/lib/env');
      resetServerEnvCache();

      const started = Date.now();
      const validReq = new Request('http://localhost:3000/api/intake', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'x-forwarded-for': '198.51.100.77',
        },
        body: JSON.stringify({
          source: 'standalone',
          specialtySlug: 'dermatologiya',
          locale: 'az',
          patientName: 'Səbinə Rzayeva',
          patientPhone: '077 888 77 66',
          referenceCodeProvided: 'PRV-000001',
          consentAccepted: true,
          consentVersion: getSiteConfig().consent.currentVersion,
          answers: VALID_CLINICAL_ANSWERS,
          turnstileToken: 'dev-test-token',
        }),
      });

      const res = await postIntake(validReq);
      const elapsedMs = Date.now() - started;
      const payload = (await res.json()) as {
        ok: boolean;
        data?: { intakeId: string; status: string };
      };

      expect(res.status).toBe(201);
      expect(elapsedMs).toBeLessThan(2000);
      expect(payload.ok).toBe(true);
      expect(payload.data?.status).toBe('received');
      expect(JSON.stringify(payload)).not.toContain('clinicalSummary');
      expect(JSON.stringify(payload)).not.toContain('differentialConsiderations');
      expect(scheduledAfterCallbacks).toHaveLength(1);

      if (payload.data?.intakeId) {
        cleanupIntakeIds.push(payload.data.intakeId);
      }

      // Run the deferred after() callback and verify it never throws
      await expect(Promise.resolve(scheduledAfterCallbacks[0]!())).resolves.toBeUndefined();
    } finally {
      if (prevBypass === undefined) {
        delete process.env.TURNSTILE_BYPASS_DEV;
      } else {
        process.env.TURNSTILE_BYPASS_DEV = prevBypass;
      }
      const { resetServerEnvCache } = await import('@/lib/env');
      resetServerEnvCache();
    }
  });
});
