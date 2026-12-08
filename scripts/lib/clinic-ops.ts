import { asc, count, desc, eq, inArray, isNull, lt } from 'drizzle-orm';
import { buildFieldAad, decryptField, type EncryptionKeyRing } from '@/lib/crypto/aes-gcm';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import {
  aiAssessments,
  appointmentRequests,
  intakeAttachments,
  intakeSubmissions,
  practiceLocations,
  rateLimitBuckets,
  specialties,
} from '@/lib/db/schema';
import { resolveLocalized } from '@/lib/i18n/localize';
import {
  processIntakeAssessmentAsync,
  stripPiiForClinicalAnalysis,
  type AIProviderAdapter,
  type ClinicalBrief,
  type KnownPatientPii,
} from '@/modules/ai-assist';
import type { ClinicalAnswers } from '@/modules/intake';
import { getSiteConfig, type SiteConfig } from '@/modules/site-config';

export interface InspectedAiAssessment {
  id: string;
  status: string;
  provider: string;
  modelName: string | null;
  outputLocale: string;
  redFlagCount: number;
  errorCode: string | null;
  attemptCount: number;
  latencyMs: number | null;
  completedAt: string | null;
  brief: ClinicalBrief | null;
}

export interface InspectedAttachment {
  id: string;
  mimeType: string;
  byteSize: number;
  angleLabel: 'overview' | 'closeup' | 'document';
  createdAt: string;
}

export interface InspectedIntake {
  id: string;
  source: 'post_booking' | 'standalone';
  specialtySlug: string;
  schemaVersion: string;
  submissionLocale: string;
  referenceCodeProvided: string | null;
  patientName: string | null;
  patientPhone: string | null;
  consentVersion: string;
  consentAcceptedAt: string;
  answers: ClinicalAnswers;
  attachments: InspectedAttachment[];
  aiAssessment: InspectedAiAssessment | null;
  retentionExpiresAt: string;
  createdAt: string;
}

export interface InspectedAppointment {
  id: string;
  referenceCode: string;
  status: string;
  consultationType: string;
  locationName: string;
  city: string;
  specialtyTitle: string | null;
  preferredDate: string;
  preferredTimeWindow: string;
  patientName: string;
  patientPhone: string;
  patientLocale: string;
  patientRequestType: 'reschedule' | 'cancel' | null;
  patientRequestedDate: string | null;
  patientRequestNote: string | null;
  patientConfirmedAt: string | null;
  followUpDate: string | null;
  followUpReason: string | null;
  followUpStatus: 'pending' | 'contacted' | 'booked' | null;
  phoneHash: string | null;
  clinicianNote: string | null;
  retentionExpiresAt: string;
  createdAt: string;
  intake: InspectedIntake | null;
}

export interface InspectedClinicReport {
  generatedAt: string;
  clinicianDisclaimer: string;
  appointments: InspectedAppointment[];
  standaloneIntakes: InspectedIntake[];
}

export interface InspectOptions {
  db?: DrizzleDb;
  config?: SiteConfig;
  keyRing?: EncryptionKeyRing;
  refCode?: string;
  redFlagsOnly?: boolean;
  limit?: number;
  includeClinicalDetails?: boolean;
}

function safeDecryptJson<T>(
  envelope: string | null,
  aad: string,
  keyRing?: EncryptionKeyRing
): T | null {
  if (!envelope) return null;
  const plaintext = decryptField(envelope, aad, keyRing);
  return JSON.parse(plaintext) as T;
}

export async function inspectClinicRecords(
  opts: InspectOptions = {}
): Promise<InspectedClinicReport> {
  const db = opts.db ?? getDb();
  const config = opts.config ?? getSiteConfig();
  const limit = opts.limit ?? 25;
  const includeClinicalDetails = opts.includeClinicalDetails ?? true;
  const workingLocale = config.locales.doctorWorkingLocale;

  const apptQuery = db
    .select({
      appointment: appointmentRequests,
      locationName: practiceLocations.name,
      city: practiceLocations.city,
      specialtyTitle: specialties.title,
    })
    .from(appointmentRequests)
    .innerJoin(practiceLocations, eq(appointmentRequests.locationId, practiceLocations.id))
    .leftJoin(specialties, eq(appointmentRequests.specialtyId, specialties.id));

  const apptRows = opts.refCode
    ? await apptQuery
        .where(eq(appointmentRequests.referenceCode, opts.refCode.trim().toUpperCase()))
        .limit(1)
    : await apptQuery.orderBy(desc(appointmentRequests.createdAt)).limit(limit);

  const allIntakes = includeClinicalDetails
    ? await db
        .select()
        .from(intakeSubmissions)
        .orderBy(desc(intakeSubmissions.createdAt))
        .limit(limit * 2)
    : [];

  const allAssessments = includeClinicalDetails ? await db.select().from(aiAssessments) : [];
  const assessmentByIntakeId = new Map(allAssessments.map((a) => [a.intakeSubmissionId, a]));

  const standaloneRows =
    !includeClinicalDetails || opts.refCode
      ? []
      : await db
          .select()
          .from(intakeSubmissions)
          .where(isNull(intakeSubmissions.appointmentRequestId))
          .orderBy(desc(intakeSubmissions.createdAt))
          .limit(limit);

  const visibleIntakeIds = Array.from(
    new Set([...allIntakes.map((row) => row.id), ...standaloneRows.map((row) => row.id)])
  );

  // Batch fetch attachment metadata ONLY (never pulling encrypted image payloads into list view)
  const attachmentRows =
    visibleIntakeIds.length > 0
      ? await db
          .select({
            id: intakeAttachments.id,
            intakeSubmissionId: intakeAttachments.intakeSubmissionId,
            mimeType: intakeAttachments.mimeType,
            byteSize: intakeAttachments.byteSize,
            angleLabel: intakeAttachments.angleLabel,
            createdAt: intakeAttachments.createdAt,
          })
          .from(intakeAttachments)
          .where(inArray(intakeAttachments.intakeSubmissionId, visibleIntakeIds))
          .orderBy(asc(intakeAttachments.createdAt))
      : [];

  const attachmentsByIntakeId = new Map<string, InspectedAttachment[]>();
  for (const att of attachmentRows) {
    const existing = attachmentsByIntakeId.get(att.intakeSubmissionId) ?? [];
    existing.push({
      id: att.id,
      mimeType: att.mimeType,
      byteSize: att.byteSize,
      angleLabel: att.angleLabel,
      createdAt: att.createdAt.toISOString(),
    });
    attachmentsByIntakeId.set(att.intakeSubmissionId, existing);
  }

  const mapIntake = (row: (typeof allIntakes)[number]): InspectedIntake => {
    const assessment = assessmentByIntakeId.get(row.id);
    const answers = JSON.parse(
      decryptField(
        row.answersEnc,
        buildFieldAad('intake_submissions', row.id, 'answers_enc'),
        opts.keyRing
      )
    ) as ClinicalAnswers;

    const patientName = row.patientNameEnc
      ? decryptField(
          row.patientNameEnc,
          buildFieldAad('intake_submissions', row.id, 'patient_name_enc'),
          opts.keyRing
        )
      : null;

    const patientPhone = row.patientPhoneEnc
      ? decryptField(
          row.patientPhoneEnc,
          buildFieldAad('intake_submissions', row.id, 'patient_phone_enc'),
          opts.keyRing
        )
      : null;

    const mappedAssessment: InspectedAiAssessment | null = assessment
      ? {
          id: assessment.id,
          status: assessment.status,
          provider: assessment.provider,
          modelName: assessment.modelName,
          outputLocale: assessment.outputLocale,
          redFlagCount: assessment.redFlagCount,
          errorCode: assessment.errorCode,
          attemptCount: assessment.attemptCount,
          latencyMs: assessment.latencyMs,
          completedAt: assessment.completedAt ? assessment.completedAt.toISOString() : null,
          brief: safeDecryptJson<ClinicalBrief>(
            assessment.briefEnc,
            buildFieldAad('ai_assessments', assessment.id, 'brief_enc'),
            opts.keyRing
          ),
        }
      : null;

    return {
      id: row.id,
      source: row.source,
      specialtySlug: row.specialtySlug,
      schemaVersion: row.schemaVersion,
      submissionLocale: row.submissionLocale,
      referenceCodeProvided: row.referenceCodeProvided,
      patientName,
      patientPhone,
      consentVersion: row.consentVersion,
      consentAcceptedAt: row.consentAcceptedAt.toISOString(),
      answers,
      attachments: attachmentsByIntakeId.get(row.id) ?? [],
      aiAssessment: mappedAssessment,
      retentionExpiresAt: row.retentionExpiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    };
  };

  const intakeByApptId = new Map<string, InspectedIntake>();
  for (const row of allIntakes) {
    if (row.appointmentRequestId) {
      intakeByApptId.set(row.appointmentRequestId, mapIntake(row));
    }
  }

  let appointments: InspectedAppointment[] = apptRows.map(
    ({ appointment, locationName, city, specialtyTitle }) => ({
      id: appointment.id,
      referenceCode: appointment.referenceCode,
      status: appointment.status,
      consultationType: appointment.consultationType,
      locationName: resolveLocalized(locationName, workingLocale),
      city: resolveLocalized(city, workingLocale),
      specialtyTitle: specialtyTitle ? resolveLocalized(specialtyTitle, workingLocale) : null,
      preferredDate: appointment.preferredDate,
      preferredTimeWindow: appointment.preferredTimeWindow,
      patientName: decryptField(
        appointment.patientNameEnc,
        buildFieldAad('appointment_requests', appointment.id, 'patient_name_enc'),
        opts.keyRing
      ),
      patientPhone: decryptField(
        appointment.patientPhoneEnc,
        buildFieldAad('appointment_requests', appointment.id, 'patient_phone_enc'),
        opts.keyRing
      ),
      patientLocale: appointment.patientLocale,
      patientRequestType: appointment.patientRequestType ?? null,
      patientRequestedDate: appointment.patientRequestedDate ?? null,
      patientRequestNote: appointment.patientRequestNoteCiphertext
        ? decryptField(
            appointment.patientRequestNoteCiphertext,
            buildFieldAad(
              'appointment_requests',
              appointment.id,
              'patient_request_note_ciphertext'
            ),
            opts.keyRing
          )
        : null,
      patientConfirmedAt: appointment.patientConfirmedAt
        ? appointment.patientConfirmedAt.toISOString()
        : null,
      followUpDate: appointment.followUpDate ?? null,
      followUpReason: appointment.followUpReason ?? null,
      followUpStatus: appointment.followUpStatus ?? null,
      phoneHash: appointment.phoneHash ?? appointment.patientPhoneHmac ?? null,
      clinicianNote:
        includeClinicalDetails && appointment.clinicianNoteCiphertext
          ? decryptField(
              appointment.clinicianNoteCiphertext,
              buildFieldAad('appointment_requests', appointment.id, 'clinician_note_ciphertext'),
              opts.keyRing
            )
          : null,
      retentionExpiresAt: appointment.retentionExpiresAt.toISOString(),
      createdAt: appointment.createdAt.toISOString(),
      intake: includeClinicalDetails ? (intakeByApptId.get(appointment.id) ?? null) : null,
    })
  );

  let standaloneIntakes = standaloneRows.map(mapIntake);

  if (opts.redFlagsOnly) {
    appointments = appointments.filter((a) => (a.intake?.aiAssessment?.redFlagCount ?? 0) > 0);
    standaloneIntakes = standaloneIntakes.filter((i) => (i.aiAssessment?.redFlagCount ?? 0) > 0);
  }

  return {
    generatedAt: new Date().toISOString(),
    clinicianDisclaimer: resolveLocalized(config.disclaimers.clinicianAi, workingLocale),
    appointments,
    standaloneIntakes,
  };
}

export interface RetryAiOptions {
  intakeSubmissionId: string;
  db?: DrizzleDb;
  config?: SiteConfig;
  keyRing?: EncryptionKeyRing;
  adapter?: AIProviderAdapter;
}

export async function retryAiAssessmentForIntake(opts: RetryAiOptions): Promise<{
  intakeSubmissionId: string;
  status: string;
  errorCode: string | null;
}> {
  const db = opts.db ?? getDb();
  const [intake] = await db
    .select()
    .from(intakeSubmissions)
    .where(eq(intakeSubmissions.id, opts.intakeSubmissionId))
    .limit(1);

  if (!intake) {
    throw new Error(`Intake submission "${opts.intakeSubmissionId}" not found`);
  }

  const answers = JSON.parse(
    decryptField(
      intake.answersEnc,
      buildFieldAad('intake_submissions', intake.id, 'answers_enc'),
      opts.keyRing
    )
  ) as Record<string, unknown>;

  let knownPii: KnownPatientPii = {};
  if (intake.patientNameEnc || intake.patientPhoneEnc) {
    knownPii = {
      patientName: intake.patientNameEnc
        ? decryptField(
            intake.patientNameEnc,
            buildFieldAad('intake_submissions', intake.id, 'patient_name_enc'),
            opts.keyRing
          )
        : null,
      patientPhone: intake.patientPhoneEnc
        ? decryptField(
            intake.patientPhoneEnc,
            buildFieldAad('intake_submissions', intake.id, 'patient_phone_enc'),
            opts.keyRing
          )
        : null,
    };
  } else if (intake.appointmentRequestId) {
    const [appt] = await db
      .select()
      .from(appointmentRequests)
      .where(eq(appointmentRequests.id, intake.appointmentRequestId))
      .limit(1);
    if (appt) {
      knownPii = {
        patientName: decryptField(
          appt.patientNameEnc,
          buildFieldAad('appointment_requests', appt.id, 'patient_name_enc'),
          opts.keyRing
        ),
        patientPhone: decryptField(
          appt.patientPhoneEnc,
          buildFieldAad('appointment_requests', appt.id, 'patient_phone_enc'),
          opts.keyRing
        ),
      };
    }
  }

  const [attCountRow] = await db
    .select({ value: count() })
    .from(intakeAttachments)
    .where(eq(intakeAttachments.intakeSubmissionId, intake.id));

  const snapshot = stripPiiForClinicalAnalysis(
    {
      ...answers,
      specialtySlug: intake.specialtySlug,
      photoCount: attCountRow?.value ?? 0,
    },
    knownPii
  );

  await processIntakeAssessmentAsync(intake.id, snapshot, knownPii, {
    db,
    config: opts.config,
    keyRing: opts.keyRing,
    adapter: opts.adapter,
  });

  const [updated] = await db
    .select({ status: aiAssessments.status, errorCode: aiAssessments.errorCode })
    .from(aiAssessments)
    .where(eq(aiAssessments.intakeSubmissionId, intake.id))
    .limit(1);

  return {
    intakeSubmissionId: intake.id,
    status: updated?.status ?? 'unknown',
    errorCode: updated?.errorCode ?? null,
  };
}

export interface PurgeSummary {
  dryRun: boolean;
  cutoffIso: string;
  deletedAiAssessments: number;
  deletedIntakes: number;
  deletedAppointments: number;
  deletedRateLimitBuckets: number;
}

export async function purgeExpiredClinicRecords(
  opts: {
    db?: DrizzleDb;
    now?: Date;
    dryRun?: boolean;
  } = {}
): Promise<PurgeSummary> {
  const db = opts.db ?? getDb();
  const now = opts.now ?? new Date();
  const dryRun = opts.dryRun ?? false;

  if (dryRun) {
    const [aiCount] = await db
      .select({ value: count() })
      .from(aiAssessments)
      .where(lt(aiAssessments.retentionExpiresAt, now));
    const [intakeCount] = await db
      .select({ value: count() })
      .from(intakeSubmissions)
      .where(lt(intakeSubmissions.retentionExpiresAt, now));
    const [apptCount] = await db
      .select({ value: count() })
      .from(appointmentRequests)
      .where(lt(appointmentRequests.retentionExpiresAt, now));
    const [bucketCount] = await db
      .select({ value: count() })
      .from(rateLimitBuckets)
      .where(lt(rateLimitBuckets.windowExpiresAt, now));

    return {
      dryRun: true,
      cutoffIso: now.toISOString(),
      deletedAiAssessments: aiCount?.value ?? 0,
      deletedIntakes: intakeCount?.value ?? 0,
      deletedAppointments: apptCount?.value ?? 0,
      deletedRateLimitBuckets: bucketCount?.value ?? 0,
    };
  }

  return db.transaction(async (tx) => {
    const deletedAi = await tx
      .delete(aiAssessments)
      .where(lt(aiAssessments.retentionExpiresAt, now))
      .returning({ id: aiAssessments.id });

    const deletedIntakes = await tx
      .delete(intakeSubmissions)
      .where(lt(intakeSubmissions.retentionExpiresAt, now))
      .returning({ id: intakeSubmissions.id });

    const deletedAppointments = await tx
      .delete(appointmentRequests)
      .where(lt(appointmentRequests.retentionExpiresAt, now))
      .returning({ id: appointmentRequests.id });

    const deletedBuckets = await tx
      .delete(rateLimitBuckets)
      .where(lt(rateLimitBuckets.windowExpiresAt, now))
      .returning({ key: rateLimitBuckets.bucketKey });

    return {
      dryRun: false,
      cutoffIso: now.toISOString(),
      deletedAiAssessments: deletedAi.length,
      deletedIntakes: deletedIntakes.length,
      deletedAppointments: deletedAppointments.length,
      deletedRateLimitBuckets: deletedBuckets.length,
    };
  });
}
