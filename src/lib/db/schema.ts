import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { FaqItem, LocalizedStringArray, LocalizedText } from './types';

// ---------------------------------------------------------------------------
// PostgreSQL Enums
// ---------------------------------------------------------------------------

export const consultationTypeEnum = pgEnum('consultation_type', [
  'in_clinic',
  'regional',
  'online',
]);

export const locationKindEnum = pgEnum('location_kind', [
  'primary_clinic',
  'regional_clinic',
  'online',
]);

export const timeWindowEnum = pgEnum('time_window', ['morning', 'midday', 'afternoon', 'any']);

export const appointmentStatusEnum = pgEnum('appointment_status', [
  'pending',
  'confirmed',
  'rescheduled',
  'cancelled',
  'completed',
  'no_show',
]);

export const intakeSourceEnum = pgEnum('intake_source', ['post_booking', 'standalone']);

export const aiAssessmentStatusEnum = pgEnum('ai_assessment_status', [
  'queued',
  'processing',
  'completed',
  'failed',
  'skipped',
]);

export const aiProviderEnum = pgEnum('ai_provider', ['gemini', 'groq', 'ollama', 'disabled']);

export const conditionKindEnum = pgEnum('condition_kind', ['condition', 'procedure']);

export const credentialKindEnum = pgEnum('credential_kind', [
  'education',
  'membership',
  'congress',
  'certificate',
]);

export const mediaKindEnum = pgEnum('media_kind', ['tv_interview', 'youtube', 'press']);

export const attachmentAngleEnum = pgEnum('attachment_angle', ['overview', 'closeup', 'document']);

// ---------------------------------------------------------------------------
// Domain A — Clinical Showcase CMS
// ---------------------------------------------------------------------------

export const specialties = pgTable(
  'specialties',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    title: jsonb('title').$type<LocalizedText>().notNull(),
    shortSummary: jsonb('short_summary').$type<LocalizedText>().notNull(),
    bodyMarkdown: jsonb('body_markdown').$type<LocalizedText>().notNull(),
    preparationNotes: jsonb('preparation_notes').$type<LocalizedText>(),
    heroImageUrl: text('hero_image_url'),
    iconKey: text('icon_key').notNull(),
    intakeSchemaSlug: text('intake_schema_slug').notNull(),
    faqs: jsonb('faqs').$type<FaqItem[]>().notNull().default([]),
    seoTitle: jsonb('seo_title').$type<LocalizedText>(),
    seoDescription: jsonb('seo_description').$type<LocalizedText>(),
    sortOrder: integer('sort_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('specialties_slug_uidx').on(t.slug),
    index('specialties_published_order_idx').on(t.isPublished, t.sortOrder),
  ]
);

export const conditionsProcedures = pgTable(
  'conditions_procedures',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    kind: conditionKindEnum('kind').notNull(),
    specialtyId: uuid('specialty_id')
      .notNull()
      .references(() => specialties.id, { onDelete: 'cascade' }),
    categoryKey: text('category_key').notNull(),
    title: jsonb('title').$type<LocalizedText>().notNull(),
    summary: jsonb('summary').$type<LocalizedText>().notNull(),
    searchKeywords: jsonb('search_keywords')
      .$type<LocalizedStringArray>()
      .notNull()
      .default({ az: [] }),
    isFeatured: boolean('is_featured').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('conditions_slug_uidx').on(t.slug),
    index('conditions_specialty_kind_idx').on(t.specialtyId, t.kind, t.isPublished),
  ]
);

export const devices = pgTable(
  'devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    manufacturer: text('manufacturer'),
    category: jsonb('category').$type<LocalizedText>().notNull(),
    summary: jsonb('summary').$type<LocalizedText>().notNull(),
    clinicalBenefits: jsonb('clinical_benefits')
      .$type<LocalizedStringArray>()
      .notNull()
      .default({ az: [] }),
    imageUrl: text('image_url'),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('devices_slug_uidx').on(t.slug),
    index('devices_published_order_idx').on(t.isPublished, t.sortOrder),
  ]
);

export const credentials = pgTable(
  'credentials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    kind: credentialKindEnum('kind').notNull(),
    title: jsonb('title').$type<LocalizedText>().notNull(),
    institution: jsonb('institution').$type<LocalizedText>().notNull(),
    country: text('country'),
    year: smallint('year').notNull(),
    imageUrl: text('image_url'),
    isFeatured: boolean('is_featured').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('credentials_slug_uidx').on(t.slug),
    index('credentials_kind_year_idx').on(t.isPublished, t.kind, t.year),
  ]
);

export const careerMilestones = pgTable(
  'career_milestones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    yearStart: smallint('year_start').notNull(),
    yearEnd: smallint('year_end'),
    roleTitle: jsonb('role_title').$type<LocalizedText>().notNull(),
    organization: jsonb('organization').$type<LocalizedText>().notNull(),
    location: jsonb('location').$type<LocalizedText>(),
    description: jsonb('description').$type<LocalizedText>(),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('career_milestones_slug_uidx').on(t.slug),
    index('career_milestones_order_idx').on(t.isPublished, t.sortOrder, t.yearStart),
  ]
);

export const patientReviews = pgTable(
  'patient_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug'),
    authorDisplayName: text('author_display_name').notNull(),
    specialtyId: uuid('specialty_id').references(() => specialties.id, { onDelete: 'set null' }),
    rating: smallint('rating').notNull(),
    quote: jsonb('quote').$type<LocalizedText>().notNull(),
    source: text('source').default('clinician'),
    sourceUrl: text('source_url'),
    reviewedAt: date('reviewed_at').notNull(),
    isVerified: boolean('is_verified').notNull().default(true),
    isVerifiedVisit: boolean('is_verified_visit').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('patient_reviews_slug_uidx').on(t.slug),
    index('patient_reviews_published_order_idx').on(t.isPublished, t.sortOrder),
    check('patient_reviews_rating_range_chk', sql`${t.rating} >= 1 AND ${t.rating} <= 5`),
  ]
);

export const beforeAfterCases = pgTable(
  'before_after_cases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    specialtyId: uuid('specialty_id')
      .notNull()
      .references(() => specialties.id, { onDelete: 'restrict' }),
    title: jsonb('title').$type<LocalizedText>().notNull(),
    clinicalContext: jsonb('clinical_context').$type<LocalizedText>().notNull(),
    sessionsCount: smallint('sessions_count'),
    beforeImageUrl: text('before_image_url').notNull(),
    afterImageUrl: text('after_image_url').notNull(),
    patientConsentDocumented: boolean('patient_consent_documented').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('before_after_cases_slug_uidx').on(t.slug),
    index('before_after_published_order_idx').on(t.isPublished, t.sortOrder),
    check(
      'before_after_consent_required_chk',
      sql`NOT ${t.isPublished} OR ${t.patientConsentDocumented} = true`
    ),
  ]
);

export const articles = pgTable(
  'articles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    specialtyId: uuid('specialty_id').references(() => specialties.id, { onDelete: 'set null' }),
    title: jsonb('title').$type<LocalizedText>().notNull(),
    excerpt: jsonb('excerpt').$type<LocalizedText>().notNull(),
    bodyMarkdown: jsonb('body_markdown').$type<LocalizedText>().notNull(),
    coverImageUrl: text('cover_image_url'),
    readingTimeMinutes: smallint('reading_time_minutes').notNull().default(4),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    isFeatured: boolean('is_featured').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(false),
    seoTitle: jsonb('seo_title').$type<LocalizedText>(),
    seoDescription: jsonb('seo_description').$type<LocalizedText>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('articles_slug_uidx').on(t.slug),
    index('articles_published_featured_idx').on(t.isPublished, t.isFeatured, t.publishedAt),
  ]
);

export const mediaAppearances = pgTable(
  'media_appearances',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    kind: mediaKindEnum('kind').notNull(),
    title: jsonb('title').$type<LocalizedText>().notNull(),
    outletName: text('outlet_name').notNull(),
    summary: jsonb('summary').$type<LocalizedText>(),
    externalUrl: text('external_url').notNull(),
    embedUrl: text('embed_url'),
    thumbnailUrl: text('thumbnail_url'),
    publishedAt: date('published_at').notNull(),
    isFeatured: boolean('is_featured').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('media_appearances_slug_uidx').on(t.slug),
    index('media_appearances_published_idx').on(t.isPublished, t.kind, t.sortOrder),
  ]
);

export const generalFaqs = pgTable(
  'general_faqs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    groupKey: text('group_key').notNull(),
    question: jsonb('question').$type<LocalizedText>().notNull(),
    answer: jsonb('answer').$type<LocalizedText>().notNull(),
    isPublished: boolean('is_published').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('general_faqs_slug_uidx').on(t.slug),
    index('general_faqs_group_order_idx').on(t.groupKey, t.isPublished, t.sortOrder),
  ]
);

// ---------------------------------------------------------------------------
// Domain B — Scheduling & Multi-Location Calendar
// ---------------------------------------------------------------------------

export const practiceLocations = pgTable(
  'practice_locations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    kind: locationKindEnum('kind').notNull(),
    name: jsonb('name').$type<LocalizedText>().notNull(),
    city: jsonb('city').$type<LocalizedText>().notNull(),
    addressLine: jsonb('address_line').$type<LocalizedText>().notNull(),
    district: jsonb('district').$type<LocalizedText>(),
    postalCode: text('postal_code'),
    phone: text('phone').notNull(),
    whatsappPhone: text('whatsapp_phone'),
    mapEmbedUrl: text('map_embed_url'),
    mapDirectionsUrl: text('map_directions_url'),
    recurringWeekdays: smallint('recurring_weekdays')
      .array()
      .notNull()
      .default(sql`'{}'::smallint[]`),
    hoursLabel: text('hours_label').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('practice_locations_slug_uidx').on(t.slug),
    index('practice_locations_active_idx').on(t.isActive, t.kind, t.sortOrder),
  ]
);

export const regionalVisitDates = pgTable(
  'regional_visit_dates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => practiceLocations.id, { onDelete: 'cascade' }),
    visitDate: date('visit_date').notNull(),
    startTime: text('start_time').notNull().default('09:00'),
    endTime: text('end_time').notNull().default('16:00'),
    notes: jsonb('notes').$type<LocalizedText>(),
    isOpenForRequests: boolean('is_open_for_requests').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('regional_visit_loc_date_uidx').on(t.locationId, t.visitDate),
    index('regional_visit_upcoming_idx').on(t.visitDate, t.isOpenForRequests),
  ]
);

export const appointmentRequests = pgTable(
  'appointment_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referenceCode: text('reference_code').notNull(),
    consultationType: consultationTypeEnum('consultation_type').notNull(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => practiceLocations.id, { onDelete: 'restrict' }),
    specialtyId: uuid('specialty_id').references(() => specialties.id, { onDelete: 'set null' }),
    regionalVisitDateId: uuid('regional_visit_date_id').references(() => regionalVisitDates.id, {
      onDelete: 'set null',
    }),
    preferredDate: date('preferred_date').notNull(),
    preferredTimeWindow: timeWindowEnum('preferred_time_window').notNull(),
    patientNameEnc: text('patient_name_enc').notNull(),
    patientPhoneEnc: text('patient_phone_enc').notNull(),
    patientPhoneHmac: text('patient_phone_hmac').notNull(),
    phoneHash: text('phone_hash'),
    clinicianNoteCiphertext: text('clinician_note_ciphertext'),
    patientLocale: text('patient_locale').notNull().default('az'),
    intakeLinkTokenHash: text('intake_link_token_hash'),
    intakeLinkExpiresAt: timestamp('intake_link_expires_at', { withTimezone: true }),
    status: appointmentStatusEnum('status').notNull().default('pending'),
    patientRequestType: text('patient_request_type').$type<'reschedule' | 'cancel'>(),
    patientRequestedDate: date('patient_requested_date'),
    patientRequestNoteCiphertext: text('patient_request_note_ciphertext'),
    patientConfirmedAt: timestamp('patient_confirmed_at', { withTimezone: true }),
    followUpDate: text('follow_up_date'),
    followUpReason: text('follow_up_reason'),
    followUpStatus: text('follow_up_status').$type<'pending' | 'contacted' | 'booked'>(),
    // Phase 2 zero-refactor hooks
    slotId: uuid('slot_id'),
    confirmedStartAt: timestamp('confirmed_start_at', { withTimezone: true }),
    confirmedEndAt: timestamp('confirmed_end_at', { withTimezone: true }),
    practitionerId: uuid('practitioner_id'),
    retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('appt_ref_uidx').on(t.referenceCode),
    uniqueIndex('appt_intake_token_uidx').on(t.intakeLinkTokenHash),
    index('appt_status_date_idx').on(t.status, t.preferredDate),
    index('appt_phone_hmac_idx').on(t.patientPhoneHmac),
    index('appt_phone_hash_idx').on(t.phoneHash),
    index('appt_retention_idx').on(t.retentionExpiresAt),
    index('appt_follow_up_idx').on(t.followUpStatus, t.followUpDate),
    check(
      'appt_patient_request_type_chk',
      sql`${t.patientRequestType} IS NULL OR ${t.patientRequestType} IN ('reschedule', 'cancel')`
    ),
    check(
      'appt_follow_up_status_chk',
      sql`${t.followUpStatus} IS NULL OR ${t.followUpStatus} IN ('pending', 'contacted', 'booked')`
    ),
  ]
);

export const regionalWaitlist = pgTable(
  'regional_waitlist',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    city: text('city').notNull(),
    fullNameCiphertext: text('full_name_ciphertext').notNull(),
    phoneCiphertext: text('phone_ciphertext').notNull(),
    specialtySlug: text('specialty_slug'),
    status: text('status').$type<'waiting' | 'notified' | 'booked'>().notNull().default('waiting'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('regional_waitlist_city_status_idx').on(t.city, t.status, t.createdAt),
    check('regional_waitlist_status_chk', sql`${t.status} IN ('waiting', 'notified', 'booked')`),
  ]
);

// ---------------------------------------------------------------------------
// Domain C — Optional Pre-Visit Intake & Clinician-Only AI Decision Support
// ---------------------------------------------------------------------------

export const intakeSubmissions = pgTable(
  'intake_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentRequestId: uuid('appointment_request_id').references(() => appointmentRequests.id, {
      onDelete: 'set null',
    }),
    source: intakeSourceEnum('source').notNull(),
    specialtySlug: text('specialty_slug').notNull(),
    schemaVersion: text('schema_version').notNull(),
    submissionLocale: text('submission_locale').notNull().default('az'),
    referenceCodeProvided: text('reference_code_provided'),
    patientNameEnc: text('patient_name_enc'),
    patientPhoneEnc: text('patient_phone_enc'),
    patientPhoneHmac: text('patient_phone_hmac'),
    answersEnc: text('answers_enc').notNull(),
    consentVersion: text('consent_version').notNull(),
    consentAcceptedAt: timestamp('consent_accepted_at', { withTimezone: true }).notNull(),
    consentLocale: text('consent_locale').notNull(),
    consentIpHmac: text('consent_ip_hmac').notNull(),
    retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('intake_appt_uidx').on(t.appointmentRequestId),
    index('intake_phone_hmac_idx').on(t.patientPhoneHmac),
    index('intake_retention_idx').on(t.retentionExpiresAt),
  ]
);

export const aiAssessments = pgTable(
  'ai_assessments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    intakeSubmissionId: uuid('intake_submission_id')
      .notNull()
      .references(() => intakeSubmissions.id, { onDelete: 'cascade' }),
    status: aiAssessmentStatusEnum('status').notNull().default('queued'),
    provider: aiProviderEnum('provider').notNull(),
    modelName: text('model_name'),
    outputLocale: text('output_locale').notNull().default('az'),
    promptVersion: text('prompt_version').notNull(),
    briefEnc: text('brief_enc'),
    redFlagCount: smallint('red_flag_count').notNull().default(0),
    errorCode: text('error_code'),
    attemptCount: smallint('attempt_count').notNull().default(0),
    latencyMs: integer('latency_ms'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('ai_assessment_intake_uidx').on(t.intakeSubmissionId),
    index('ai_assessment_status_idx').on(t.status, t.createdAt),
    index('ai_assessment_retention_idx').on(t.retentionExpiresAt),
  ]
);

export const intakeAttachments = pgTable(
  'intake_attachments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    intakeSubmissionId: uuid('intake_submission_id')
      .notNull()
      .references(() => intakeSubmissions.id, { onDelete: 'cascade' }),
    payloadEnc: text('payload_enc').notNull(),
    mimeType: text('mime_type').notNull(),
    byteSize: integer('byte_size').notNull(),
    angleLabel: attachmentAngleEnum('angle_label').notNull().default('overview'),
    retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('intake_attachments_intake_idx').on(t.intakeSubmissionId, t.createdAt),
    index('intake_attachments_retention_idx').on(t.retentionExpiresAt),
    check('intake_attachments_size_chk', sql`${t.byteSize} > 0 AND ${t.byteSize} <= 5242880`),
  ]
);

// ---------------------------------------------------------------------------
// Domain D — Security Infrastructure
// ---------------------------------------------------------------------------

export const rateLimitBuckets = pgTable(
  'rate_limit_buckets',
  {
    bucketKey: text('bucket_key').primaryKey(),
    hitCount: integer('hit_count').notNull().default(1),
    windowExpiresAt: timestamp('window_expires_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('rate_limit_expires_idx').on(t.windowExpiresAt)]
);

// ---------------------------------------------------------------------------
// Domain E — Dynamic Clinic Settings & Validated Case Media Storage
// ---------------------------------------------------------------------------

export const clinicSettings = pgTable(
  'clinic_settings',
  {
    id: text('id').primaryKey().default('default'),
    clinicName: jsonb('clinic_name').$type<LocalizedText>().notNull(),
    addressLine: jsonb('address_line').$type<LocalizedText>().notNull(),
    district: jsonb('district').$type<LocalizedText>().notNull(),
    city: jsonb('city').$type<LocalizedText>().notNull(),
    postalCode: text('postal_code').notNull(),
    phoneDisplay: text('phone_display').notNull(),
    whatsappDigits: text('whatsapp_digits').notNull(),
    email: text('email').notNull(),
    mapDirectionsUrl: text('map_directions_url').notNull(),
    weekdayHours: text('weekday_hours').notNull(),
    saturdayCities: jsonb('saturday_cities').$type<LocalizedText>().notNull(),
    sundayCities: jsonb('sunday_cities').$type<LocalizedText>().notNull(),
    doctorTitle: jsonb('doctor_title').$type<LocalizedText>().notNull(),
    experienceYears: smallint('experience_years').notNull().default(15),
    mission: jsonb('mission').$type<LocalizedText>().notNull(),
    socialWhatsapp: text('social_whatsapp').notNull(),
    socialInstagram: text('social_instagram').notNull(),
    socialFacebook: text('social_facebook').notNull(),
    socialTiktok: text('social_tiktok').notNull(),
    socialYoutube: text('social_youtube').notNull(),
    announcementEnabled: boolean('announcement_enabled').notNull().default(false),
    announcementText: jsonb('announcement_text')
      .$type<LocalizedText>()
      .notNull()
      .default({ az: '', ru: '', en: '' }),
    announcementTone: text('announcement_tone').notNull().default('info'),
    showBeforeAfter: boolean('show_before_after').notNull().default(false),
    enablePhotoIntake: boolean('enable_photo_intake').notNull().default(true),
    enableOnlineConsultation: boolean('enable_online_consultation').notNull().default(false),
    enableSelfCheckTools: boolean('enable_self_check_tools').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('clinic_settings_singleton_chk', sql`${t.id} = 'default'`),
    check(
      'clinic_settings_announcement_tone_chk',
      sql`${t.announcementTone} IN ('info', 'warning')`
    ),
    check(
      'clinic_settings_experience_years_chk',
      sql`${t.experienceYears} >= 1 AND ${t.experienceYears} <= 80`
    ),
  ]
);

export const caseMediaAssets = pgTable(
  'case_media_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    mimeType: text('mime_type').notNull(),
    byteSize: integer('byte_size').notNull(),
    dataBase64: text('data_base64').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('case_media_assets_size_chk', sql`${t.byteSize} > 0 AND ${t.byteSize} <= 3145728`),
    check(
      'case_media_assets_mime_chk',
      sql`${t.mimeType} IN ('image/jpeg', 'image/png', 'image/webp')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Domain F — Post-Visit Verified Reviews, Aftercare Sheets & Blocked Dates
// ---------------------------------------------------------------------------

export const reviewInvites = pgTable(
  'review_invites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointmentRequests.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    specialtyLabel: text('specialty_label'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('review_invites_token_hash_uidx').on(t.tokenHash),
    index('review_invites_appointment_idx').on(t.appointmentId, t.createdAt),
  ]
);

export const aftercareSheets = pgTable(
  'aftercare_sheets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointmentRequests.id, { onDelete: 'cascade' }),
    templateKey: text('template_key').notNull(),
    title: text('title').notNull(),
    instructionsCiphertext: text('instructions_ciphertext').notNull(),
    shareTokenHash: text('share_token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('aftercare_sheets_share_token_hash_uidx').on(t.shareTokenHash),
    index('aftercare_sheets_appointment_idx').on(t.appointmentId, t.createdAt),
  ]
);

export const blockedDates = pgTable(
  'blocked_dates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    date: date('date').notNull(),
    scope: text('scope').$type<'all' | 'baku' | 'regional'>().notNull().default('all'),
    reason: text('reason').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('blocked_dates_date_uidx').on(t.date),
    index('blocked_dates_scope_date_idx').on(t.scope, t.date),
    check('blocked_dates_scope_chk', sql`${t.scope} IN ('all', 'baku', 'regional')`),
  ]
);

// ---------------------------------------------------------------------------
// Domain G — Dynamic Clinic Photo Gallery & Video Reels Showcase
// ---------------------------------------------------------------------------

export const clinicMediaItems = pgTable(
  'clinic_media_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    mediaType: text('media_type').$type<'photo' | 'video_reel'>().notNull(),
    category: text('category').$type<'doctor' | 'hospital' | 'procedure' | 'education'>().notNull(),
    titleAz: text('title_az').notNull(),
    titleRu: text('title_ru').notNull().default(''),
    titleEn: text('title_en').notNull().default(''),
    captionAz: text('caption_az').notNull().default(''),
    captionRu: text('caption_ru').notNull().default(''),
    captionEn: text('caption_en').notNull().default(''),
    mediaAssetId: uuid('media_asset_id').references(() => caseMediaAssets.id, {
      onDelete: 'set null',
    }),
    localImagePath: text('local_image_path'),
    videoUrl: text('video_url'),
    durationLabel: text('duration_label'),
    displayOrder: integer('display_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('clinic_media_items_published_order_idx').on(
      t.isPublished,
      t.mediaType,
      t.displayOrder,
      t.createdAt
    ),
    index('clinic_media_items_asset_idx').on(t.mediaAssetId),
    check('clinic_media_items_type_chk', sql`${t.mediaType} IN ('photo', 'video_reel')`),
    check(
      'clinic_media_items_category_chk',
      sql`${t.category} IN ('doctor', 'hospital', 'procedure', 'education')`
    ),
  ]
);
