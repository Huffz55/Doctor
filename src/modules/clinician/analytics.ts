import { gte } from 'drizzle-orm';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import {
  appointmentRequests,
  intakeAttachments,
  intakeSubmissions,
  patientReviews,
  regionalWaitlist,
  specialties,
} from '@/lib/db/schema';
import { resolveLocalized } from '@/lib/i18n/localize';
import { normalizeWaitlistCity, WAITLIST_CITIES, WAITLIST_CITY_LABELS } from '@/modules/waitlist';

export type AnalyticsRange = '30d' | '90d' | 'all';

export interface AnalyticsBarItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
}

export interface ClinicianAnalyticsDTO {
  range: AnalyticsRange;
  generatedAt: string;
  summary: {
    totalRequests: number;
    confirmedOrCompletedCount: number;
    confirmedOrCompletedRate: number;
    attendanceConfirmedCount: number;
    returningPatientCount: number;
    attachmentUploadCount: number;
    attachmentUploadRate: number;
  };
  byLocationFormat: AnalyticsBarItem[];
  byStatus: AnalyticsBarItem[];
  topSpecialties: AnalyticsBarItem[];
  waitlistByCity: AnalyticsBarItem[];
  reviews: {
    averageRating: number | null;
    publishedCount: number;
    verifiedVisitCount: number;
    pendingApprovalCount: number;
  };
}

export function parseAnalyticsRange(raw: string | null | undefined): AnalyticsRange {
  if (raw === '90d' || raw === 'all') return raw;
  return '30d';
}

function getCutoffDate(range: AnalyticsRange, now: Date): Date | null {
  if (range === 'all') return null;
  const days = range === '90d' ? 90 : 30;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

function toPercentage(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

/**
 * Computes zero-PII operational clinic statistics from PostgreSQL.
 * Strictly for doctor-only analytics reporting.
 */
export async function getClinicianAnalytics(
  rawRange: AnalyticsRange = '30d',
  db: DrizzleDb = getDb(),
  now: Date = new Date()
): Promise<ClinicianAnalyticsDTO> {
  const range = parseAnalyticsRange(rawRange);
  const cutoff = getCutoffDate(range, now);

  const [apptRows, intakeRows, attachmentRows, waitlistRows, reviewRows, specialtyRows] =
    await Promise.all([
      cutoff
        ? db
            .select({
              id: appointmentRequests.id,
              consultationType: appointmentRequests.consultationType,
              specialtyId: appointmentRequests.specialtyId,
              status: appointmentRequests.status,
              phoneHash: appointmentRequests.phoneHash,
              patientConfirmedAt: appointmentRequests.patientConfirmedAt,
            })
            .from(appointmentRequests)
            .where(gte(appointmentRequests.createdAt, cutoff))
        : db
            .select({
              id: appointmentRequests.id,
              consultationType: appointmentRequests.consultationType,
              specialtyId: appointmentRequests.specialtyId,
              status: appointmentRequests.status,
              phoneHash: appointmentRequests.phoneHash,
              patientConfirmedAt: appointmentRequests.patientConfirmedAt,
            })
            .from(appointmentRequests),
      cutoff
        ? db
            .select({
              id: intakeSubmissions.id,
              appointmentRequestId: intakeSubmissions.appointmentRequestId,
            })
            .from(intakeSubmissions)
            .where(gte(intakeSubmissions.createdAt, cutoff))
        : db
            .select({
              id: intakeSubmissions.id,
              appointmentRequestId: intakeSubmissions.appointmentRequestId,
            })
            .from(intakeSubmissions),
      db
        .select({
          intakeSubmissionId: intakeAttachments.intakeSubmissionId,
        })
        .from(intakeAttachments),
      cutoff
        ? db
            .select({
              city: regionalWaitlist.city,
              status: regionalWaitlist.status,
            })
            .from(regionalWaitlist)
            .where(gte(regionalWaitlist.createdAt, cutoff))
        : db
            .select({
              city: regionalWaitlist.city,
              status: regionalWaitlist.status,
            })
            .from(regionalWaitlist),
      db
        .select({
          rating: patientReviews.rating,
          isPublished: patientReviews.isPublished,
          isVerified: patientReviews.isVerified,
          isVerifiedVisit: patientReviews.isVerifiedVisit,
        })
        .from(patientReviews),
      db
        .select({
          id: specialties.id,
          title: specialties.title,
        })
        .from(specialties),
    ]);

  const totalRequests = apptRows.length;
  const confirmedOrCompletedCount = apptRows.filter(
    (a) => a.status === 'confirmed' || a.status === 'completed'
  ).length;
  const attendanceConfirmedCount = apptRows.filter((a) => a.patientConfirmedAt !== null).length;

  // Returning patients: distinct non-null phoneHash with 2+ requests
  const phoneCounts = new Map<string, number>();
  for (const row of apptRows) {
    if (!row.phoneHash) continue;
    phoneCounts.set(row.phoneHash, (phoneCounts.get(row.phoneHash) ?? 0) + 1);
  }
  let returningPatientCount = 0;
  for (const count of phoneCounts.values()) {
    if (count >= 2) returningPatientCount += 1;
  }

  // Pre-visit photo/report upload rate across requests/intakes in range
  const intakesWithAttachments = new Set(attachmentRows.map((a) => a.intakeSubmissionId));
  const apptIdsInRange = new Set(apptRows.map((a) => a.id));
  const attachedApptIds = new Set<string>();
  let standaloneAttachedCount = 0;

  for (const intake of intakeRows) {
    if (!intakesWithAttachments.has(intake.id)) continue;
    if (intake.appointmentRequestId && apptIdsInRange.has(intake.appointmentRequestId)) {
      attachedApptIds.add(intake.appointmentRequestId);
    } else if (!intake.appointmentRequestId) {
      standaloneAttachedCount += 1;
    }
  }

  const attachmentUploadCount = attachedApptIds.size + standaloneAttachedCount;
  const attachmentDenominator = totalRequests + standaloneAttachedCount;
  const attachmentUploadRate = toPercentage(attachmentUploadCount, attachmentDenominator);

  // 1. Location & format split
  const bakuCount = apptRows.filter((a) => a.consultationType === 'in_clinic').length;
  const regionalCount = apptRows.filter((a) => a.consultationType === 'regional').length;
  const onlineCount = apptRows.filter((a) => a.consultationType === 'online').length;
  const byLocationFormat: AnalyticsBarItem[] = [
    {
      key: 'in_clinic',
      label: 'Bakı',
      count: bakuCount,
      percentage: toPercentage(bakuCount, totalRequests),
    },
    {
      key: 'regional',
      label: 'Regionlar',
      count: regionalCount,
      percentage: toPercentage(regionalCount, totalRequests),
    },
    {
      key: 'online',
      label: 'Onlayn',
      count: onlineCount,
      percentage: toPercentage(onlineCount, totalRequests),
    },
  ];

  // 2. Status distribution
  const pendingCount = apptRows.filter((a) => a.status === 'pending').length;
  const confirmedCount = apptRows.filter((a) => a.status === 'confirmed').length;
  const completedCount = apptRows.filter((a) => a.status === 'completed').length;
  const cancelledCount = apptRows.filter((a) => a.status === 'cancelled').length;
  const byStatus: AnalyticsBarItem[] = [
    {
      key: 'pending',
      label: 'Gözləmədə',
      count: pendingCount,
      percentage: toPercentage(pendingCount, totalRequests),
    },
    {
      key: 'confirmed',
      label: 'Təsdiqlənib',
      count: confirmedCount,
      percentage: toPercentage(confirmedCount, totalRequests),
    },
    {
      key: 'completed',
      label: 'Tamamlanıb',
      count: completedCount,
      percentage: toPercentage(completedCount, totalRequests),
    },
    {
      key: 'cancelled',
      label: 'Ləğv edilib',
      count: cancelledCount,
      percentage: toPercentage(cancelledCount, totalRequests),
    },
  ];

  // 3. Top requested specialties
  const specialtyTitleById = new Map(
    specialtyRows.map((s) => [s.id, resolveLocalized(s.title, 'az')])
  );
  const specialtyCounts = new Map<string, { label: string; count: number }>();
  for (const appt of apptRows) {
    const key = appt.specialtyId ?? 'general';
    const label = appt.specialtyId
      ? (specialtyTitleById.get(appt.specialtyId) ?? 'Ümumi dermatoloji qəbul')
      : 'Ümumi dermatoloji qəbul';
    const existing = specialtyCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      specialtyCounts.set(key, { label, count: 1 });
    }
  }
  const topSpecialties: AnalyticsBarItem[] = Array.from(specialtyCounts.entries())
    .sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label))
    .slice(0, 6)
    .map(([key, item]) => ({
      key,
      label: item.label,
      count: item.count,
      percentage: toPercentage(item.count, totalRequests),
    }));

  // 4. Regional waitlist demand by city (normalized into the 4 canonical Azerbaijani cities)
  const cityCounts = new Map<string, { label: string; count: number }>();
  for (const slug of WAITLIST_CITIES) {
    cityCounts.set(slug, { label: WAITLIST_CITY_LABELS[slug], count: 0 });
  }
  let normalizedTotalWaitlist = 0;
  for (const entry of waitlistRows) {
    const rawCity = entry.city.trim();
    if (!rawCity) continue;
    normalizedTotalWaitlist += 1;
    const canonicalSlug = normalizeWaitlistCity(rawCity);
    if (canonicalSlug) {
      const bucket = cityCounts.get(canonicalSlug);
      if (bucket) {
        bucket.count += 1;
      } else {
        cityCounts.set(canonicalSlug, { label: WAITLIST_CITY_LABELS[canonicalSlug], count: 1 });
      }
    } else {
      const fallbackKey = rawCity.toLowerCase();
      const existing = cityCounts.get(fallbackKey);
      if (existing) {
        existing.count += 1;
      } else {
        cityCounts.set(fallbackKey, { label: rawCity, count: 1 });
      }
    }
  }
  const waitlistByCity: AnalyticsBarItem[] = Array.from(cityCounts.entries())
    .sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label, 'az'))
    .map(([slug, item]) => ({
      key: slug,
      label: item.label,
      count: item.count,
      percentage: toPercentage(item.count, normalizedTotalWaitlist),
    }));

  // 5. Verified patient reviews summary
  const publishedReviews = reviewRows.filter((r) => r.isPublished);
  const verifiedReviews = publishedReviews.filter((r) => r.isVerified || r.isVerifiedVisit);
  const ratingPool = verifiedReviews.length > 0 ? verifiedReviews : publishedReviews;
  const averageRating =
    ratingPool.length > 0
      ? Number((ratingPool.reduce((sum, r) => sum + r.rating, 0) / ratingPool.length).toFixed(1))
      : null;
  const pendingApprovalCount = reviewRows.filter((r) => !r.isPublished).length;
  const verifiedVisitCount = reviewRows.filter((r) => r.isVerifiedVisit).length;

  return {
    range,
    generatedAt: now.toISOString(),
    summary: {
      totalRequests,
      confirmedOrCompletedCount,
      confirmedOrCompletedRate: toPercentage(confirmedOrCompletedCount, totalRequests),
      attendanceConfirmedCount,
      returningPatientCount,
      attachmentUploadCount,
      attachmentUploadRate,
    },
    byLocationFormat,
    byStatus,
    topSpecialties,
    waitlistByCity,
    reviews: {
      averageRating,
      publishedCount: publishedReviews.length,
      verifiedVisitCount,
      pendingApprovalCount,
    },
  };
}
