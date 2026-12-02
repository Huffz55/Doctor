import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '@/lib/db/client';
import { aiAssessments, appointmentRequests, intakeSubmissions } from '@/lib/db/schema';
import { seedPilotClinic } from '@/lib/db/seed';
import type { AIProviderAdapter, ClinicalBrief } from '@/modules/ai-assist';
import { processIntakeAssessmentAsync } from '@/modules/ai-assist';
import { submitPreVisitIntake } from '@/modules/intake';
import { createAppointmentRequest, getSchedulingOptions } from '@/modules/scheduling';
import { getSiteConfig } from '@/modules/site-config';
import {
  inspectClinicRecords,
  purgeExpiredClinicRecords,
  retryAiAssessmentForIntake,
} from '../../scripts/lib/clinic-ops';

function nextTuesday(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const cleanupIntakes: string[] = [];
const cleanupRefs: string[] = [];

afterEach(async () => {
  const db = getDb();
  while (cleanupIntakes.length > 0) {
    const id = cleanupIntakes.pop()!;
    await db.delete(intakeSubmissions).where(eq(intakeSubmissions.id, id));
  }
  while (cleanupRefs.length > 0) {
    const ref = cleanupRefs.pop()!;
    await db.delete(appointmentRequests).where(eq(appointmentRequests.referenceCode, ref));
  }
  await db.execute(
    sql`DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'appointments:%' OR bucket_key LIKE 'intake:%'`
  );
});

describe('Phase 1 authorized clinician CLI operations', () => {
  it('decrypts appointments, linked intakes, and AI clinical briefs with red-flag filtering and disclaimer', async () => {
    const db = getDb();
    await seedPilotClinic(db);
    const config = getSiteConfig();
    const sched = await getSchedulingOptions('az', { db });

    const booking = await createAppointmentRequest(
      {
        patientName: 'Fərid Məmmədli',
        patientPhone: '077 901 22 33',
        consultationType: 'in_clinic',
        locationId: sched.primaryLocation!.id,
        preferredDate: nextTuesday(),
        preferredTimeWindow: 'morning',
        locale: 'az',
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.91' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupRefs.push(booking.referenceCode);

    const intake = await submitPreVisitIntake(
      {
        source: 'post_booking',
        intakeLinkToken: booking.intakeLinkToken,
        specialtySlug: 'dermatocerrahiyye',
        locale: 'az',
        consentAccepted: true,
        consentVersion: config.consent.currentVersion,
        answers: {
          ageBand: '45_59',
          sexAtBirth: 'male',
          chiefComplaintCategory: 'mole_lesion',
          affectedAreas: ['trunk'],
          symptomDuration: '1_4_weeks',
          symptomSeverity: 8,
          symptomProgression: 'worsening',
          warningSigns: ['rapid_mole_change', 'bleeding_lesion'],
          allergies: [],
          currentMedications: [],
          priorTreatments: [],
          comorbidityFlags: ['none'],
          clinicalNotes: 'Kürəkdəki xal son 3 həftədə böyüyüb və qanayır.',
        },
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.92' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupIntakes.push(intake.publicResponse.intakeId);

    const brief: ClinicalBrief = {
      clinicalSummary: '45-59 yaşlı pasiyentdə kürək nahiyəsində sürətlə böyüyən və qanayan nevus.',
      differentialConsiderations: [
        {
          condition: 'Atipik nevus / Melanoma inkarı',
          rationale:
            'Sürətli dəyişiklik və qanama yüksək prioritetli dermatoskopik baxış tələb edir.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [
        {
          finding: 'Qanayan və sürətlə böyüyən piqmentli törəmə',
          urgency: 'urgent_same_day',
          reason:
            'Təcili rəqəmsal dermatoskopiya və eksizion biopsiya qiymətləndirməsi tələb olunur.',
        },
      ],
      suggestedFollowUpQuestions: [
        'Ailədə melanoma və ya dəri xərçəngi tarixçəsi varmı?',
        'Törəmə mexaniki travmaya məruz qalıbmı?',
      ],
      mandatoryDisclaimer: config.disclaimers.clinicianAi.az,
    };

    const adapter: AIProviderAdapter = {
      provider: 'gemini',
      modelName: 'gemini-2.5-flash',
      generateClinicalBrief: vi.fn(async () => brief),
    };

    await processIntakeAssessmentAsync(
      intake.asyncJob.intakeSubmissionId,
      intake.asyncJob.snapshot,
      intake.asyncJob.knownPii,
      { db, adapter, config }
    );

    const report = await inspectClinicRecords({
      db,
      refCode: booking.referenceCode,
      redFlagsOnly: true,
    });

    expect(report.clinicianDisclaimer).toBe(config.disclaimers.clinicianAi.az);
    expect(report.appointments).toHaveLength(1);
    const entry = report.appointments[0]!;
    expect(entry.patientName).toBe('Fərid Məmmədli');
    expect(entry.patientPhone).toBe('+994779012233');
    expect(entry.intake?.answers.chiefComplaintCategory).toBe('mole_lesion');
    expect(entry.intake?.aiAssessment?.status).toBe('completed');
    expect(entry.intake?.aiAssessment?.redFlagCount).toBe(1);
    expect(entry.intake?.aiAssessment?.brief?.redFlags[0]?.urgency).toBe('urgent_same_day');

    // Verify retry helper re-runs assessment cleanly
    const retryResult = await retryAiAssessmentForIntake({
      intakeSubmissionId: intake.publicResponse.intakeId,
      db,
      adapter,
      config,
    });
    expect(retryResult.status).toBe('completed');
  });

  it('purges only retention-expired patient records in safe FK order and preserves active records', async () => {
    const db = getDb();
    const config = getSiteConfig();
    const sched = await getSchedulingOptions('az', { db });

    // Create an expired booking + intake and an active booking
    const expiredBooking = await createAppointmentRequest(
      {
        patientName: 'Expired Patient',
        patientPhone: '050 222 33 44',
        consultationType: 'in_clinic',
        locationId: sched.primaryLocation!.id,
        preferredDate: nextTuesday(),
        preferredTimeWindow: 'afternoon',
        locale: 'az',
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.93' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupRefs.push(expiredBooking.referenceCode);

    const expiredIntake = await submitPreVisitIntake(
      {
        source: 'post_booking',
        intakeLinkToken: expiredBooking.intakeLinkToken,
        specialtySlug: 'dermatologiya',
        locale: 'az',
        consentAccepted: true,
        consentVersion: config.consent.currentVersion,
        answers: {
          ageBand: '18_29',
          chiefComplaintCategory: 'acne_spots',
          affectedAreas: ['face'],
          symptomDuration: '1_6_months',
          symptomSeverity: 4,
          symptomProgression: 'stable',
          warningSigns: ['none'],
          allergies: [],
          currentMedications: [],
          priorTreatments: [],
          comorbidityFlags: ['none'],
          clinicalNotes: '',
        },
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.94' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupIntakes.push(expiredIntake.publicResponse.intakeId);

    const activeBooking = await createAppointmentRequest(
      {
        patientName: 'Active Patient',
        patientPhone: '055 777 88 99',
        consultationType: 'in_clinic',
        locationId: sched.primaryLocation!.id,
        preferredDate: nextTuesday(),
        preferredTimeWindow: 'any',
        locale: 'az',
        turnstileToken: 'ok',
      },
      { clientIp: '198.51.100.95' },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    cleanupRefs.push(activeBooking.referenceCode);

    // Backdate retention_expires_at strictly on the expired pair
    const pastDate = new Date('2020-01-01T00:00:00Z');
    await db
      .update(aiAssessments)
      .set({ retentionExpiresAt: pastDate })
      .where(eq(aiAssessments.intakeSubmissionId, expiredIntake.publicResponse.intakeId));
    await db
      .update(intakeSubmissions)
      .set({ retentionExpiresAt: pastDate })
      .where(eq(intakeSubmissions.id, expiredIntake.publicResponse.intakeId));
    await db
      .update(appointmentRequests)
      .set({ retentionExpiresAt: pastDate })
      .where(eq(appointmentRequests.referenceCode, expiredBooking.referenceCode));

    // Dry-run must count without deleting
    const drySummary = await purgeExpiredClinicRecords({ db, dryRun: true });
    expect(drySummary.dryRun).toBe(true);
    expect(drySummary.deletedAppointments).toBeGreaterThanOrEqual(1);
    expect(drySummary.deletedIntakes).toBeGreaterThanOrEqual(1);
    expect(drySummary.deletedAiAssessments).toBeGreaterThanOrEqual(1);

    // Real purge deletes expired rows and preserves activeBooking
    const applySummary = await purgeExpiredClinicRecords({ db, dryRun: false });
    expect(applySummary.dryRun).toBe(false);
    expect(applySummary.deletedAppointments).toBeGreaterThanOrEqual(1);

    const [expiredRow] = await db
      .select()
      .from(appointmentRequests)
      .where(eq(appointmentRequests.referenceCode, expiredBooking.referenceCode));
    const [activeRow] = await db
      .select()
      .from(appointmentRequests)
      .where(eq(appointmentRequests.referenceCode, activeBooking.referenceCode));

    expect(expiredRow).toBeUndefined();
    expect(activeRow).toBeDefined();
  });
});
