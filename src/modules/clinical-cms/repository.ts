import { and, asc, desc, eq, gte } from 'drizzle-orm';
import type { DrizzleDb } from '@/lib/db/client';
import {
  articles,
  beforeAfterCases,
  careerMilestones,
  conditionsProcedures,
  credentials,
  devices,
  generalFaqs,
  mediaAppearances,
  patientReviews,
  practiceLocations,
  regionalVisitDates,
  specialties,
} from '@/lib/db/schema';

export async function queryPublishedSpecialties(db: DrizzleDb) {
  return db
    .select()
    .from(specialties)
    .where(eq(specialties.isPublished, true))
    .orderBy(asc(specialties.sortOrder));
}

export async function queryPublishedSpecialtyBySlug(db: DrizzleDb, slug: string) {
  const [row] = await db
    .select()
    .from(specialties)
    .where(and(eq(specialties.slug, slug), eq(specialties.isPublished, true)))
    .limit(1);
  return row ?? null;
}

export async function queryPublishedConditions(db: DrizzleDb, specialtyId?: string) {
  const whereClause = specialtyId
    ? and(
        eq(conditionsProcedures.isPublished, true),
        eq(conditionsProcedures.specialtyId, specialtyId)
      )
    : eq(conditionsProcedures.isPublished, true);

  return db
    .select()
    .from(conditionsProcedures)
    .where(whereClause)
    .orderBy(asc(conditionsProcedures.sortOrder));
}

export async function queryPublishedDevices(db: DrizzleDb) {
  return db
    .select()
    .from(devices)
    .where(eq(devices.isPublished, true))
    .orderBy(asc(devices.sortOrder));
}

export async function queryPublishedCredentials(db: DrizzleDb) {
  return db
    .select()
    .from(credentials)
    .where(eq(credentials.isPublished, true))
    .orderBy(asc(credentials.sortOrder), desc(credentials.year));
}

export async function queryPublishedMilestones(db: DrizzleDb) {
  return db
    .select()
    .from(careerMilestones)
    .where(eq(careerMilestones.isPublished, true))
    .orderBy(asc(careerMilestones.sortOrder), desc(careerMilestones.yearStart));
}

export async function queryPublishedReviews(db: DrizzleDb) {
  return db
    .select()
    .from(patientReviews)
    .where(eq(patientReviews.isPublished, true))
    .orderBy(asc(patientReviews.sortOrder), desc(patientReviews.reviewedAt));
}

/**
 * Strictly enforces both publication AND documented patient consent at query level,
 * mirroring the PostgreSQL CHECK constraint.
 */
export async function queryConsentedBeforeAfterCases(db: DrizzleDb) {
  return db
    .select()
    .from(beforeAfterCases)
    .where(
      and(
        eq(beforeAfterCases.isPublished, true),
        eq(beforeAfterCases.patientConsentDocumented, true)
      )
    )
    .orderBy(asc(beforeAfterCases.sortOrder));
}

export async function queryPublishedArticles(db: DrizzleDb, featuredOnly = false) {
  const whereClause = featuredOnly
    ? and(eq(articles.isPublished, true), eq(articles.isFeatured, true))
    : eq(articles.isPublished, true);

  return db.select().from(articles).where(whereClause).orderBy(desc(articles.publishedAt));
}

export async function queryPublishedArticleBySlug(db: DrizzleDb, slug: string) {
  const [row] = await db
    .select()
    .from(articles)
    .where(and(eq(articles.slug, slug), eq(articles.isPublished, true)))
    .limit(1);
  return row ?? null;
}

export async function queryPublishedMediaAppearances(db: DrizzleDb) {
  return db
    .select()
    .from(mediaAppearances)
    .where(eq(mediaAppearances.isPublished, true))
    .orderBy(asc(mediaAppearances.sortOrder), desc(mediaAppearances.publishedAt));
}

export async function queryPublishedGeneralFaqs(db: DrizzleDb) {
  return db
    .select()
    .from(generalFaqs)
    .where(eq(generalFaqs.isPublished, true))
    .orderBy(asc(generalFaqs.sortOrder));
}

export async function queryActivePracticeLocations(db: DrizzleDb) {
  return db
    .select()
    .from(practiceLocations)
    .where(eq(practiceLocations.isActive, true))
    .orderBy(asc(practiceLocations.sortOrder));
}

export async function queryUpcomingRegionalVisits(db: DrizzleDb, todayIso: string, limit = 6) {
  return db
    .select({
      id: regionalVisitDates.id,
      visitDate: regionalVisitDates.visitDate,
      startTime: regionalVisitDates.startTime,
      endTime: regionalVisitDates.endTime,
      notes: regionalVisitDates.notes,
      locationSlug: practiceLocations.slug,
      city: practiceLocations.city,
      locationName: practiceLocations.name,
    })
    .from(regionalVisitDates)
    .innerJoin(practiceLocations, eq(regionalVisitDates.locationId, practiceLocations.id))
    .where(
      and(
        eq(regionalVisitDates.isOpenForRequests, true),
        eq(practiceLocations.isActive, true),
        gte(regionalVisitDates.visitDate, todayIso)
      )
    )
    .orderBy(asc(regionalVisitDates.visitDate))
    .limit(limit);
}
