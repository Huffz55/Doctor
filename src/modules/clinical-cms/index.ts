import { CMS_CACHE_TAG, cachePublicRead, hasOverrides } from '@/lib/cache/public-read-cache';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized, resolveLocalizedArray } from '@/lib/i18n/localize';
import { getResolvedClinicConfig, isSectionEnabled, type SiteConfig } from '@/modules/site-config';
import {
  queryActivePracticeLocations,
  queryConsentedBeforeAfterCases,
  queryPublishedArticleBySlug,
  queryPublishedArticles,
  queryPublishedConditions,
  queryPublishedCredentials,
  queryPublishedDevices,
  queryPublishedGeneralFaqs,
  queryPublishedMediaAppearances,
  queryPublishedMilestones,
  queryPublishedReviews,
  queryPublishedSpecialties,
  queryPublishedSpecialtyBySlug,
  queryUpcomingRegionalVisits,
} from './repository';
import type {
  AboutProfileDTO,
  ArticleDetailDTO,
  ArticleSummaryDTO,
  BeforeAfterCaseDTO,
  BeforeAfterGalleryDTO,
  ConditionProcedureDTO,
  GlobalSearchIndexDTO,
  GuidesAndMediaDTO,
  HomeShowcaseDTO,
  SpecialtyDetailDTO,
  SpecialtySummaryDTO,
} from './types';

export * from './types';

export interface CmsQueryOptions {
  db?: DrizzleDb;
  config?: SiteConfig;
  now?: Date;
}

async function resolveCtx(opts: CmsQueryOptions = {}) {
  const db = opts.db ?? getDb();
  const config = opts.config ?? (await getResolvedClinicConfig({ db: opts.db }));
  return {
    db,
    config,
    now: opts.now ?? new Date(),
  };
}

async function loadListActiveSpecialties(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<SpecialtySummaryDTO[]> {
  const { db } = await resolveCtx(opts);
  const rows = await queryPublishedSpecialties(db);

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: resolveLocalized(row.title, locale),
    shortSummary: resolveLocalized(row.shortSummary, locale),
    heroImageUrl: row.heroImageUrl,
    iconKey: row.iconKey,
    intakeSchemaSlug: row.intakeSchemaSlug,
  }));
}

async function loadListPublishedArticleSlugs(opts: CmsQueryOptions = {}): Promise<string[]> {
  const { db } = await resolveCtx(opts);
  const rows = await queryPublishedArticles(db, false);
  return rows.map((row) => row.slug);
}

async function loadHomeShowcaseData(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<HomeShowcaseDTO> {
  const { db, config, now } = await resolveCtx(opts);
  const todayIso = now.toISOString().slice(0, 10);

  const [specialtyRows, deviceRows, reviewRows, caseRows, articleRows, faqRows, regionalRows] =
    await Promise.all([
      queryPublishedSpecialties(db),
      config.features.enableDevices ? queryPublishedDevices(db) : Promise.resolve([]),
      config.features.enableReviews ? queryPublishedReviews(db) : Promise.resolve([]),
      config.features.enableBeforeAfter ? queryConsentedBeforeAfterCases(db) : Promise.resolve([]),
      queryPublishedArticles(db, true),
      queryPublishedGeneralFaqs(db),
      config.features.enableRegionalSchedule
        ? queryUpcomingRegionalVisits(db, todayIso, 24)
        : Promise.resolve([]),
    ]);

  const specialtyById = new Map(
    specialtyRows.map((row) => [
      row.id,
      { slug: row.slug, title: resolveLocalized(row.title, locale) },
    ])
  );

  const specialtiesDto: SpecialtySummaryDTO[] = specialtyRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: resolveLocalized(row.title, locale),
    shortSummary: resolveLocalized(row.shortSummary, locale),
    heroImageUrl: row.heroImageUrl,
    iconKey: row.iconKey,
    intakeSchemaSlug: row.intakeSchemaSlug,
  }));

  const deviceItems = deviceRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    manufacturer: row.manufacturer,
    category: resolveLocalized(row.category, locale),
    summary: resolveLocalized(row.summary, locale),
    clinicalBenefits: resolveLocalizedArray(row.clinicalBenefits, locale),
    imageUrl: row.imageUrl,
  }));

  const reviewItems = reviewRows.map((row) => ({
    id: row.id,
    authorDisplayName: row.authorDisplayName,
    specialtyTitle: row.specialtyId ? (specialtyById.get(row.specialtyId)?.title ?? null) : null,
    rating: row.rating,
    quote: resolveLocalized(row.quote, locale),
    source: row.source ?? 'clinician',
    sourceUrl: row.sourceUrl,
    reviewedAt: row.reviewedAt,
    isVerified: row.isVerified,
  }));

  const beforeAfterItems: BeforeAfterCaseDTO[] = caseRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    specialtySlug: specialtyById.get(row.specialtyId)?.slug ?? '',
    specialtyTitle: specialtyById.get(row.specialtyId)?.title ?? '',
    title: resolveLocalized(row.title, locale),
    clinicalContext: resolveLocalized(row.clinicalContext, locale),
    sessionsCount: row.sessionsCount,
    beforeImageUrl: row.beforeImageUrl,
    afterImageUrl: row.afterImageUrl,
    patientConsentDocumented: true,
  }));

  const featuredArticles: ArticleSummaryDTO[] = articleRows.slice(0, 3).map((row) => ({
    id: row.id,
    slug: row.slug,
    specialtySlug: row.specialtyId ? (specialtyById.get(row.specialtyId)?.slug ?? null) : null,
    specialtyTitle: row.specialtyId ? (specialtyById.get(row.specialtyId)?.title ?? null) : null,
    title: resolveLocalized(row.title, locale),
    excerpt: resolveLocalized(row.excerpt, locale),
    coverImageUrl: row.coverImageUrl,
    readingTimeMinutes: row.readingTimeMinutes,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    isFeatured: row.isFeatured,
  }));

  const upcomingRegionalVisits = regionalRows.map((row) => ({
    id: row.id,
    locationSlug: row.locationSlug,
    city: resolveLocalized(row.city, locale),
    locationName: resolveLocalized(row.locationName, locale),
    visitDate: row.visitDate,
    startTime: row.startTime,
    endTime: row.endTime,
    notes: row.notes ? resolveLocalized(row.notes, locale) : null,
  }));

  return {
    locale,
    specialties: specialtiesDto,
    schedule: {
      enabled: config.features.enableRegionalSchedule,
      weekdayHours: config.primaryClinic.weekdayHours,
      saturdayCities: resolveLocalized(config.regionalSummary.saturdayCities, locale),
      sundayCities: resolveLocalized(config.regionalSummary.sundayCities, locale),
      upcomingRegionalVisits,
    },
    devices: {
      enabled: isSectionEnabled('enableDevices', deviceItems.length, config),
      items: deviceItems,
    },
    beforeAfter: {
      enabled: isSectionEnabled('enableBeforeAfter', beforeAfterItems.length, config),
      items: isSectionEnabled('enableBeforeAfter', beforeAfterItems.length, config)
        ? beforeAfterItems
        : [],
    },
    reviews: {
      enabled: isSectionEnabled('enableReviews', reviewItems.length, config),
      summary: config.ratingSummary,
      items: reviewItems,
    },
    featuredArticles,
    faqs: faqRows.map((row) => ({
      question: resolveLocalized(row.question, locale),
      answer: resolveLocalized(row.answer, locale),
    })),
    medicalDisclaimer: resolveLocalized(config.disclaimers.publicMedical, locale),
  };
}

async function loadAboutProfileData(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<AboutProfileDTO> {
  const { db, config } = await resolveCtx(opts);

  const [milestoneRows, credentialRows, specialtyRows, conditionRows] = await Promise.all([
    queryPublishedMilestones(db),
    config.features.enableCertificates ? queryPublishedCredentials(db) : Promise.resolve([]),
    queryPublishedSpecialties(db),
    queryPublishedConditions(db),
  ]);

  const specialtyById = new Map(
    specialtyRows.map((row) => [
      row.id,
      { slug: row.slug, title: resolveLocalized(row.title, locale) },
    ])
  );

  const credentialItems = credentialRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    title: resolveLocalized(row.title, locale),
    institution: resolveLocalized(row.institution, locale),
    country: row.country,
    year: row.year,
    imageUrl: row.imageUrl,
    isFeatured: row.isFeatured,
  }));

  const directory: ConditionProcedureDTO[] = conditionRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    specialtySlug: specialtyById.get(row.specialtyId)?.slug ?? '',
    specialtyTitle: specialtyById.get(row.specialtyId)?.title ?? '',
    categoryKey: row.categoryKey,
    title: resolveLocalized(row.title, locale),
    summary: resolveLocalized(row.summary, locale),
    searchKeywords: resolveLocalizedArray(row.searchKeywords, locale),
    isFeatured: row.isFeatured,
  }));

  return {
    locale,
    milestones: milestoneRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      yearStart: row.yearStart,
      yearEnd: row.yearEnd,
      roleTitle: resolveLocalized(row.roleTitle, locale),
      organization: resolveLocalized(row.organization, locale),
      location: row.location ? resolveLocalized(row.location, locale) : null,
      description: row.description ? resolveLocalized(row.description, locale) : null,
    })),
    credentials: {
      enabled: isSectionEnabled('enableCertificates', credentialItems.length, config),
      items: credentialItems,
    },
    directory,
    medicalDisclaimer: resolveLocalized(config.disclaimers.publicMedical, locale),
  };
}

async function loadSpecialtyBySlug(
  slug: string,
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<SpecialtyDetailDTO | null> {
  const { db, config } = await resolveCtx(opts);
  const row = await queryPublishedSpecialtyBySlug(db, slug);
  if (!row) return null;

  const relatedRows = await queryPublishedConditions(db, row.id);
  const title = resolveLocalized(row.title, locale);
  const shortSummary = resolveLocalized(row.shortSummary, locale);

  return {
    id: row.id,
    slug: row.slug,
    title,
    shortSummary,
    bodyMarkdown: resolveLocalized(row.bodyMarkdown, locale),
    preparationNotes: row.preparationNotes ? resolveLocalized(row.preparationNotes, locale) : null,
    heroImageUrl: row.heroImageUrl,
    iconKey: row.iconKey,
    intakeSchemaSlug: row.intakeSchemaSlug,
    faqs: (row.faqs ?? []).map((item) => ({
      question: resolveLocalized(item.question, locale),
      answer: resolveLocalized(item.answer, locale),
    })),
    seoTitle: row.seoTitle ? resolveLocalized(row.seoTitle, locale) : title,
    seoDescription: row.seoDescription
      ? resolveLocalized(row.seoDescription, locale)
      : shortSummary,
    relatedItems: relatedRows.map((item) => ({
      id: item.id,
      slug: item.slug,
      kind: item.kind,
      specialtySlug: row.slug,
      specialtyTitle: title,
      categoryKey: item.categoryKey,
      title: resolveLocalized(item.title, locale),
      summary: resolveLocalized(item.summary, locale),
      searchKeywords: resolveLocalizedArray(item.searchKeywords, locale),
      isFeatured: item.isFeatured,
    })),
    medicalDisclaimer: resolveLocalized(config.disclaimers.publicMedical, locale),
  };
}

async function loadBeforeAfterGallery(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<BeforeAfterGalleryDTO> {
  const { db, config } = await resolveCtx(opts);
  const disclaimer = resolveLocalized(config.disclaimers.publicMedical, locale);

  if (!config.features.enableBeforeAfter) {
    return { enabled: false, cases: [], medicalDisclaimer: disclaimer };
  }

  const [caseRows, specialtyRows] = await Promise.all([
    queryConsentedBeforeAfterCases(db),
    queryPublishedSpecialties(db),
  ]);

  const specialtyById = new Map(
    specialtyRows.map((row) => [
      row.id,
      { slug: row.slug, title: resolveLocalized(row.title, locale) },
    ])
  );

  const cases: BeforeAfterCaseDTO[] = caseRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    specialtySlug: specialtyById.get(row.specialtyId)?.slug ?? '',
    specialtyTitle: specialtyById.get(row.specialtyId)?.title ?? '',
    title: resolveLocalized(row.title, locale),
    clinicalContext: resolveLocalized(row.clinicalContext, locale),
    sessionsCount: row.sessionsCount,
    beforeImageUrl: row.beforeImageUrl,
    afterImageUrl: row.afterImageUrl,
    patientConsentDocumented: true,
  }));

  const enabled = isSectionEnabled('enableBeforeAfter', cases.length, config);
  return {
    enabled,
    cases: enabled ? cases : [],
    medicalDisclaimer: disclaimer,
  };
}

async function loadGuidesAndMedia(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<GuidesAndMediaDTO> {
  const { db, config } = await resolveCtx(opts);
  const [articleRows, mediaRows, specialtyRows] = await Promise.all([
    queryPublishedArticles(db, false),
    queryPublishedMediaAppearances(db),
    queryPublishedSpecialties(db),
  ]);

  const specialtyById = new Map(
    specialtyRows.map((row) => [
      row.id,
      { slug: row.slug, title: resolveLocalized(row.title, locale) },
    ])
  );

  return {
    locale,
    articles: articleRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      specialtySlug: row.specialtyId ? (specialtyById.get(row.specialtyId)?.slug ?? null) : null,
      specialtyTitle: row.specialtyId ? (specialtyById.get(row.specialtyId)?.title ?? null) : null,
      title: resolveLocalized(row.title, locale),
      excerpt: resolveLocalized(row.excerpt, locale),
      coverImageUrl: row.coverImageUrl,
      readingTimeMinutes: row.readingTimeMinutes,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      isFeatured: row.isFeatured,
    })),
    mediaAppearances: mediaRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      kind: row.kind,
      title: resolveLocalized(row.title, locale),
      outletName: row.outletName,
      summary: row.summary ? resolveLocalized(row.summary, locale) : null,
      externalUrl: row.externalUrl,
      embedUrl: row.embedUrl,
      thumbnailUrl: row.thumbnailUrl,
      publishedAt: row.publishedAt,
      isFeatured: row.isFeatured,
    })),
    medicalDisclaimer: resolveLocalized(config.disclaimers.publicMedical, locale),
  };
}

async function loadArticleBySlug(
  slug: string,
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<ArticleDetailDTO | null> {
  const { db, config } = await resolveCtx(opts);
  const row = await queryPublishedArticleBySlug(db, slug);
  if (!row) return null;

  const specialtyRows = row.specialtyId ? await queryPublishedSpecialties(db) : [];
  const matchingSpecialty = row.specialtyId
    ? specialtyRows.find((s) => s.id === row.specialtyId)
    : undefined;

  const title = resolveLocalized(row.title, locale);
  const excerpt = resolveLocalized(row.excerpt, locale);

  return {
    id: row.id,
    slug: row.slug,
    specialtySlug: matchingSpecialty?.slug ?? null,
    specialtyTitle: matchingSpecialty ? resolveLocalized(matchingSpecialty.title, locale) : null,
    title,
    excerpt,
    bodyMarkdown: resolveLocalized(row.bodyMarkdown, locale),
    coverImageUrl: row.coverImageUrl,
    readingTimeMinutes: row.readingTimeMinutes,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    isFeatured: row.isFeatured,
    seoTitle: row.seoTitle ? resolveLocalized(row.seoTitle, locale) : title,
    seoDescription: row.seoDescription ? resolveLocalized(row.seoDescription, locale) : excerpt,
    medicalDisclaimer: resolveLocalized(config.disclaimers.publicMedical, locale),
  };
}

async function loadGlobalSearchIndex(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<GlobalSearchIndexDTO> {
  const { db, config } = await resolveCtx(opts);
  const [specialtyRows, articleRows, conditionRows, faqRows, locationRows] = await Promise.all([
    queryPublishedSpecialties(db),
    queryPublishedArticles(db, false),
    queryPublishedConditions(db),
    queryPublishedGeneralFaqs(db),
    queryActivePracticeLocations(db),
  ]);

  const specialtySlugById = new Map(specialtyRows.map((row) => [row.id, row.slug]));

  return {
    specialties: specialtyRows.map((row) => ({
      slug: row.slug,
      title: resolveLocalized(row.title, locale),
      summary: resolveLocalized(row.shortSummary, locale),
    })),
    articles: articleRows.map((row) => ({
      slug: row.slug,
      title: resolveLocalized(row.title, locale),
      excerpt: resolveLocalized(row.excerpt, locale),
    })),
    conditions: conditionRows.map((row) => ({
      slug: row.slug,
      specialtySlug: specialtySlugById.get(row.specialtyId) ?? 'dermatologiya',
      title: resolveLocalized(row.title, locale),
      summary: resolveLocalized(row.summary, locale),
      keywords: resolveLocalizedArray(row.searchKeywords, locale),
    })),
    faqs: faqRows.map((row) => ({
      slug: row.slug,
      question: resolveLocalized(row.question, locale),
      answer: resolveLocalized(row.answer, locale),
    })),
    locations: locationRows
      .filter((loc) => loc.kind !== 'online' || config.features.enableOnlineConsultation)
      .filter((loc) => loc.kind !== 'regional_clinic' || config.features.enableRegionalSchedule)
      .map((loc) => ({
        slug: loc.slug,
        city: resolveLocalized(loc.city, locale),
        name: resolveLocalized(loc.name, locale),
        hoursLabel: loc.hoursLabel,
        kind: loc.kind,
      })),
  };
}

const cached = {
  specialties: cachePublicRead('cms:specialties', CMS_CACHE_TAG, (locale: Locale) =>
    loadListActiveSpecialties(locale)
  ),
  articleSlugs: cachePublicRead('cms:article-slugs', CMS_CACHE_TAG, () =>
    loadListPublishedArticleSlugs()
  ),
  home: cachePublicRead('cms:home', CMS_CACHE_TAG, (locale: Locale) =>
    loadHomeShowcaseData(locale)
  ),
  about: cachePublicRead('cms:about', CMS_CACHE_TAG, (locale: Locale) =>
    loadAboutProfileData(locale)
  ),
  specialty: cachePublicRead('cms:specialty', CMS_CACHE_TAG, (slug: string, locale: Locale) =>
    loadSpecialtyBySlug(slug, locale)
  ),
  cases: cachePublicRead('cms:cases', CMS_CACHE_TAG, (locale: Locale) =>
    loadBeforeAfterGallery(locale)
  ),
  guides: cachePublicRead('cms:guides', CMS_CACHE_TAG, (locale: Locale) =>
    loadGuidesAndMedia(locale)
  ),
  article: cachePublicRead('cms:article', CMS_CACHE_TAG, (slug: string, locale: Locale) =>
    loadArticleBySlug(slug, locale)
  ),
  searchIndex: cachePublicRead('cms:search-index', CMS_CACHE_TAG, (locale: Locale) =>
    loadGlobalSearchIndex(locale)
  ),
};

export function listActiveSpecialties(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<SpecialtySummaryDTO[]> {
  return hasOverrides(opts) ? loadListActiveSpecialties(locale, opts) : cached.specialties(locale);
}

export function listPublishedArticleSlugs(opts: CmsQueryOptions = {}): Promise<string[]> {
  return hasOverrides(opts) ? loadListPublishedArticleSlugs(opts) : cached.articleSlugs();
}

export function getHomeShowcaseData(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<HomeShowcaseDTO> {
  return hasOverrides(opts) ? loadHomeShowcaseData(locale, opts) : cached.home(locale);
}

export function getAboutProfileData(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<AboutProfileDTO> {
  return hasOverrides(opts) ? loadAboutProfileData(locale, opts) : cached.about(locale);
}

export function getSpecialtyBySlug(
  slug: string,
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<SpecialtyDetailDTO | null> {
  return hasOverrides(opts)
    ? loadSpecialtyBySlug(slug, locale, opts)
    : cached.specialty(slug, locale);
}

export function getBeforeAfterGallery(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<BeforeAfterGalleryDTO> {
  return hasOverrides(opts) ? loadBeforeAfterGallery(locale, opts) : cached.cases(locale);
}

export function getGuidesAndMedia(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<GuidesAndMediaDTO> {
  return hasOverrides(opts) ? loadGuidesAndMedia(locale, opts) : cached.guides(locale);
}

export function getArticleBySlug(
  slug: string,
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<ArticleDetailDTO | null> {
  return hasOverrides(opts) ? loadArticleBySlug(slug, locale, opts) : cached.article(slug, locale);
}

export function getGlobalSearchIndex(
  locale: Locale,
  opts: CmsQueryOptions = {}
): Promise<GlobalSearchIndexDTO> {
  return hasOverrides(opts) ? loadGlobalSearchIndex(locale, opts) : cached.searchIndex(locale);
}
