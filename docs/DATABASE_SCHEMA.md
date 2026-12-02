# Database Schema Specification — PostgreSQL + Drizzle ORM

> **Driver:** `drizzle-orm/node-postgres` with `pg.Pool` (PostgreSQL 16+)
> **Isolation:** Dedicated single-tenant database per specialist clinic ([ADR-0001](./ADR/0001-single-tenant-golden-blueprint.md))
> **Localization:** Zod-validated `JSONB { az, ru, en }` on clinical tables with `az` fallback ([ADR-0005](./ADR/0005-jsonb-localized-clinical-content.md))
> **Encryption:** Application-layer AES-256-GCM (`v1:<kid>:<iv>:<tag>:<ct>`) with row-bound AAD for all patient PII, intake answers, and AI clinical briefs ([ADR-0003](./ADR/0003-aes-256-gcm-encryption-and-cli-inspection.md))

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    specialties ||--o{ conditions_procedures : "categorizes"
    specialties ||--o{ before_after_cases : "classifies"
    specialties ||--o{ articles : "relates_to"
    specialties ||--o{ patient_reviews : "optionally_relates_to"
    specialties ||--o{ appointment_requests : "optionally_targets"

    practice_locations ||--o{ regional_visit_dates : "schedules"
    practice_locations ||--o{ appointment_requests : "receives"
    regional_visit_dates ||--o{ appointment_requests : "optionally_anchors"

    appointment_requests ||--o| intake_submissions : "optionally_links"
    intake_submissions ||--o| ai_assessments : "generates"

    devices {
        uuid id PK
        text slug UK
    }
    credentials {
        uuid id PK
        text kind
    }
    career_milestones {
        uuid id PK
        int year_start
    }
    media_appearances {
        uuid id PK
        text kind
    }
    general_faqs {
        uuid id PK
        text group_key
    }
    rate_limit_buckets {
        text bucket_key PK
        int hit_count
    }
```

---

## 2. Shared JSONB & Domain Value Types (`src/lib/db/types.ts`)

Drizzle's `.$type<T>()` provides compile-time safety only; all writes and seed records must additionally pass runtime Zod validation using these shared schemas:

```typescript
import { z } from 'zod';

export const SUPPORTED_LOCALES = ['az', 'ru', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const LocalizedTextSchema = z.object({
  az: z.string().trim().min(1),
  ru: z.string().trim().optional(),
  en: z.string().trim().optional(),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const LocalizedStringArraySchema = z.object({
  az: z.array(z.string().trim().min(1)),
  ru: z.array(z.string().trim().min(1)).optional(),
  en: z.array(z.string().trim().min(1)).optional(),
});
export type LocalizedStringArray = z.infer<typeof LocalizedStringArraySchema>;

export const FaqItemSchema = z.object({
  question: LocalizedTextSchema,
  answer: LocalizedTextSchema,
});
export type FaqItem = z.infer<typeof FaqItemSchema>;
```

---

## 3. PostgreSQL Enums (`src/lib/db/schema.ts`)

| Enum Name | Values | Usage |
| :--- | :--- | :--- |
| `consultation_type` | `'in_clinic'`, `'regional'`, `'online'` | Selected booking mode (`online` gated by `site-config`) |
| `location_kind` | `'primary_clinic'`, `'regional_clinic'`, `'online'` | Categorizes practice locations |
| `time_window` | `'morning'`, `'midday'`, `'afternoon'`, `'any'` | Coarse preferred visit window in Phase 1 |
| `appointment_status` | `'pending'`, `'confirmed'`, `'rescheduled'`, `'cancelled'`, `'completed'`, `'no_show'` | Phase 1 inserts `'pending'`; Phase 2 transitions full lifecycle |
| `intake_source` | `'post_booking'`, `'standalone'` | Distinguishes Step 2 linked intake vs standalone `/intake` |
| `ai_assessment_status` | `'queued'`, `'processing'`, `'completed'`, `'failed'`, `'skipped'` | Async AI state machine |
| `ai_provider` | `'gemini'`, `'groq'`, `'ollama'`, `'disabled'` | Provider recorded per AI assessment for auditability |
| `condition_kind` | `'condition'`, `'procedure'` | Filterable split in About page searchable directory |
| `credential_kind` | `'education'`, `'membership'`, `'congress'`, `'certificate'` | Filterable tabs & lightbox grouping on About page |
| `media_kind` | `'tv_interview'`, `'youtube'`, `'press'` | Filterable media section on Guides & Media page |

---

## 4. Table Definitions

All tables use Drizzle ORM's array-based extra-config syntax `pgTable('name', { ... }, (t) => [ ... ])`, UUID primary keys (`defaultRandom()`), and `timestamptz` audit columns (`created_at`, `updated_at`).

### 4.1 Domain A — Clinical Showcase CMS (`clinical-cms`)

#### 1. `specialties`
Stores the 6 medical disciplines for the pilot (`dermatologiya`, `trixologiya`, `venerologiya`, `dermatocerrahiyye`, `lazer-dermatologiyasi`, `kosmetologiya`).

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `slug` | `text` | `NOT NULL UNIQUE` | URL slug (e.g., `lazer-dermatologiyasi`) |
| `title` | `jsonb` | `NOT NULL` (`LocalizedText`) | Display title (e.g., `Lazer dermatologiyası`) |
| `short_summary` | `jsonb` | `NOT NULL` (`LocalizedText`) | Card & hero lead copy |
| `body_markdown` | `jsonb` | `NOT NULL` (`LocalizedText`) | Detailed clinical overview rendered safely |
| `preparation_notes` | `jsonb` | `NULL` (`LocalizedText`) | Pre-visit patient preparation guidance |
| `hero_image_url` | `text` | `NULL` | Local `/media/...` visual path |
| `icon_key` | `text` | `NOT NULL` | Semantic clinical icon key (`lucide-react`) |
| `intake_schema_slug` | `text` | `NOT NULL` | Links specialty page CTA to matching `/intake?specialty=<slug>` |
| `faqs` | `jsonb` | `NOT NULL DEFAULT '[]'` (`FaqItem[]`) | Specialty-specific FAQs (also emitted as `FAQPage` JSON-LD) |
| `seo_title` | `jsonb` | `NULL` (`LocalizedText`) | Optional metadata override |
| `seo_description` | `jsonb` | `NULL` (`LocalizedText`) | Optional meta description override |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display ordering |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `uniqueIndex('specialties_slug_uidx').on(t.slug)`, `index('specialties_published_order_idx').on(t.isPublished, t.sortOrder)`.

---

#### 2. `conditions_procedures`
Searchable, categorized catalog of dermatological conditions (psoriasis, eczema, acne, rosacea, alopecia, STIs, moles/papillomas) and procedures (dermoscopy, cryotherapy, radiofrequency excision, laser resurfacing, PRP, botulinum therapy).

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `slug` | `text` | `NOT NULL UNIQUE` | URL/anchor slug |
| `kind` | `condition_kind` | `NOT NULL` | `'condition'` or `'procedure'` |
| `specialty_id` | `uuid` | `NOT NULL FK -> specialties.id ON DELETE CASCADE` | Parent specialty |
| `category_key` | `text` | `NOT NULL` | Filter category key (e.g., `inflammatory`, `hair`, `surgical`, `laser`, `aesthetic`) |
| `title` | `jsonb` | `NOT NULL` (`LocalizedText`) | Condition or procedure name |
| `summary` | `jsonb` | `NOT NULL` (`LocalizedText`) | Plain-language clinical explanation (1–3 sentences) |
| `search_keywords` | `jsonb` | `NOT NULL DEFAULT '{"az":[]}'` (`LocalizedStringArray`) | Synonyms/common patient terms (e.g., `sədəf`, `psoriaz`, `sızanaq`, `akne`) |
| `is_featured` | `boolean` | `NOT NULL DEFAULT false` | Highlighted on specialty detail pages |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Ordering within category |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `uniqueIndex('conditions_slug_uidx').on(t.slug)`, `index('conditions_specialty_kind_idx').on(t.specialtyId, t.kind, t.isPublished)`.

---

#### 3. `devices`
Plug-and-Play showcase (`enableDevices`) of clinical diagnostic and laser technologies.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `slug` | `text` | `NOT NULL UNIQUE` | Stable slug |
| `name` | `text` | `NOT NULL` | Official device/platform name (e.g., `FotoFinder Dermoscope`, `CO2 Fractional Laser`) |
| `manufacturer` | `text` | `NULL` | Brand/country of origin |
| `category` | `jsonb` | `NOT NULL` (`LocalizedText`) | Device class (e.g., Digital Dermoscopy, Laser System) |
| `summary` | `jsonb` | `NOT NULL` (`LocalizedText`) | Clinical purpose in patient-accessible language |
| `clinical_benefits` | `jsonb` | `NOT NULL DEFAULT '{"az":[]}'` (`LocalizedStringArray`) | Key precision/safety advantages |
| `image_url` | `text` | `NULL` | Clean studio/clinical image path |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display order |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

---

#### 4. `credentials`
Plug-and-Play gallery (`enableCertificates`) of international memberships (EADV, etc.), congresses, diplomas, and board certifications with lightbox zoom.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `kind` | `credential_kind` | `NOT NULL` | `'education'`, `'membership'`, `'congress'`, or `'certificate'` |
| `title` | `jsonb` | `NOT NULL` (`LocalizedText`) | Credential or congress title |
| `institution` | `jsonb` | `NOT NULL` (`LocalizedText`) | Issuing body or society |
| `country` | `text` | `NULL` | Issuing country |
| `year` | `smallint` | `NOT NULL` | Award or attendance year |
| `image_url` | `text` | `NULL` | High-res scan/certificate image for lightbox |
| `is_featured` | `boolean` | `NOT NULL DEFAULT false` | Surfaced in About highlights |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display order |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `index('credentials_kind_year_idx').on(t.isPublished, t.kind, t.year)`.

---

#### 5. `career_milestones`
Year-anchored education and clinical career timeline for the About page.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `year_start` | `smallint` | `NOT NULL` | Starting year |
| `year_end` | `smallint` | `NULL` | Ending year (`NULL` renders as "Present") |
| `role_title` | `jsonb` | `NOT NULL` (`LocalizedText`) | Academic degree or clinical position |
| `organization` | `jsonb` | `NOT NULL` (`LocalizedText`) | University or hospital name |
| `location` | `jsonb` | `NULL` (`LocalizedText`) | City / country |
| `description` | `jsonb` | `NULL` (`LocalizedText`) | Concise scope note |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Explicit timeline sort override |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

---

#### 6. `patient_reviews`
Plug-and-Play verified reviews showcase (`enableReviews`) paired with aggregate Google rating summary configured in `site-config`.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `author_display_name` | `text` | `NOT NULL` | Initials or public reviewer name (e.g., `Nigar M.`) |
| `specialty_id` | `uuid` | `NULL FK -> specialties.id ON DELETE SET NULL` | Optional treatment area |
| `rating` | `smallint` | `NOT NULL CHECK (rating BETWEEN 1 AND 5)` | 1–5 star score |
| `quote` | `jsonb` | `NOT NULL` (`LocalizedText`) | Review excerpt |
| `source` | `text` | `NOT NULL DEFAULT 'google'` | `'google'` or `'clinic_verified'` |
| `source_url` | `text` | `NULL` | Optional public review link |
| `reviewed_at` | `date` | `NOT NULL` | Review date |
| `is_verified` | `boolean` | `NOT NULL DEFAULT true` | Verified badge status |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display order |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

---

#### 7. `before_after_cases`
Plug-and-Play ethical case gallery (`enableBeforeAfter`, safe production default `false`). Protected by database-level consent enforcement and UI Reveal Gate ([ADR-0007](./ADR/0007-plug-and-play-sections-and-ethical-before-after-gate.md)).

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `slug` | `text` | `NOT NULL UNIQUE` | Case identifier |
| `specialty_id` | `uuid` | `NOT NULL FK -> specialties.id ON DELETE RESTRICT` | Clinical specialty |
| `title` | `jsonb` | `NOT NULL` (`LocalizedText`) | Clinical case title |
| `clinical_context` | `jsonb` | `NOT NULL` (`LocalizedText`) | Brief non-identifying treatment summary (protocol, timeframe) |
| `sessions_count` | `smallint` | `NULL` | Number of sessions if applicable |
| `before_image_url` | `text` | `NOT NULL` | Pre-treatment image path |
| `after_image_url` | `text` | `NOT NULL` | Post-treatment image path |
| `patient_consent_documented` | `boolean` | `NOT NULL DEFAULT false` | Signed publication consent on file |
| `is_published` | `boolean` | `NOT NULL DEFAULT false` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display order |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Check Constraint:** `check('before_after_consent_required_chk', sql\`NOT is_published OR patient_consent_documented = true\`)`.

---

#### 8. `articles`
Patient Guides / clinical blog articles. Every rendered article page displays the mandatory Medical Disclaimer.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `slug` | `text` | `NOT NULL UNIQUE` | URL slug |
| `specialty_id` | `uuid` | `NULL FK -> specialties.id ON DELETE SET NULL` | Related medical specialty |
| `title` | `jsonb` | `NOT NULL` (`LocalizedText`) | Article headline |
| `excerpt` | `jsonb` | `NOT NULL` (`LocalizedText`) | Card summary |
| `body_markdown` | `jsonb` | `NOT NULL` (`LocalizedText`) | Structured educational markdown |
| `cover_image_url` | `text` | `NULL` | Clean editorial image |
| `reading_time_minutes` | `smallint` | `NOT NULL DEFAULT 4` | Estimated reading time |
| `published_at` | `timestamptz` | `NULL` | Publication timestamp |
| `is_featured` | `boolean` | `NOT NULL DEFAULT false` | Surfaced on Home page |
| `is_published` | `boolean` | `NOT NULL DEFAULT false` | Publishing toggle |
| `seo_title` | `jsonb` | `NULL` (`LocalizedText`) | Optional SEO title |
| `seo_description` | `jsonb` | `NULL` (`LocalizedText`) | Optional SEO description |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `uniqueIndex('articles_slug_uidx').on(t.slug)`, `index('articles_published_featured_idx').on(t.isPublished, t.isFeatured, t.publishedAt)`.

---

#### 9. `media_appearances`
Television interviews, YouTube educational talks, and press publications.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `kind` | `media_kind` | `NOT NULL` | `'tv_interview'`, `'youtube'`, or `'press'` |
| `title` | `jsonb` | `NOT NULL` (`LocalizedText`) | Interview or talk title |
| `outlet_name` | `text` | `NOT NULL` | Broadcaster or channel name |
| `summary` | `jsonb` | `NULL` (`LocalizedText`) | Topic summary |
| `external_url` | `text` | `NOT NULL` | Watch/read URL |
| `embed_url` | `text` | `NULL` | Privacy-enhanced embed URL (`youtube-nocookie.com`) |
| `thumbnail_url` | `text` | `NULL` | Local poster thumbnail |
| `published_at` | `date` | `NOT NULL` | Air or publication date |
| `is_featured` | `boolean` | `NOT NULL DEFAULT false` | Highlighted on Guides/About |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display order |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

---

#### 10. `general_faqs`
Home page and pre-visit preparation FAQs grouped cleanly by topic (`first_visit`, `preparation`, `booking`, `regional`).

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `group_key` | `text` | `NOT NULL` | Logical section key |
| `question` | `jsonb` | `NOT NULL` (`LocalizedText`) | Question text |
| `answer` | `jsonb` | `NOT NULL` (`LocalizedText`) | Plain-language answer |
| `is_published` | `boolean` | `NOT NULL DEFAULT true` | Publishing toggle |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display order |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

---

### 4.2 Domain B — Scheduling & Multi-Location Calendar (`scheduling`)

#### 11. `practice_locations`
Models the primary Baku clinic, regional clinic cities (Lənkəran, Şəki, Gəncə, Salyan), and feature-flagged Online Consultation channel.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `slug` | `text` | `NOT NULL UNIQUE` | e.g., `baku-melhem`, `lenkeran`, `seki`, `gence`, `salyan`, `online` |
| `kind` | `location_kind` | `NOT NULL` | `'primary_clinic'`, `'regional_clinic'`, or `'online'` |
| `name` | `jsonb` | `NOT NULL` (`LocalizedText`) | Clinic/hospital name (e.g., `Məlhəm Beynəlxalq Hospital`) |
| `city` | `jsonb` | `NOT NULL` (`LocalizedText`) | City label |
| `address_line` | `jsonb` | `NOT NULL` (`LocalizedText`) | Street address (`Nakhchivanski 433`) |
| `district` | `jsonb` | `NULL` (`LocalizedText`) | District (`Nizami`) |
| `postal_code` | `text` | `NULL` | Postal code (`AZ1118`) |
| `phone` | `text` | `NOT NULL` | Direct clinic phone (`+994 77 712 22 71`) |
| `whatsapp_phone` | `text` | `NULL` | Normalized WhatsApp digits (`994777122271`) |
| `map_embed_url` | `text` | `NULL` | Safe Google Maps embed URL |
| `map_directions_url` | `text` | `NULL` | External directions link |
| `recurring_weekdays` | `smallint[]` | `NOT NULL DEFAULT '{}'` | ISO weekdays (`1`=Mon .. `7`=Sun). Baku: `[1,2,3,4,5]`; Lənkəran/Şəki: `[6]`; Gəncə/Salyan: `[7]` |
| `hours_label` | `text` | `NOT NULL` | e.g., `09:00–16:00` |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Active status |
| `sort_order` | `integer` | `NOT NULL DEFAULT 0` | Display ordering |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

---

#### 12. `regional_visit_dates`
Explicit dated acceptance days for regional cities so patients see exact upcoming dates for Lənkəran, Şəki, Gəncə, and Salyan (falling back to `practice_locations.recurring_weekdays` when no future date rows exist for a city).

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `location_id` | `uuid` | `NOT NULL FK -> practice_locations.id ON DELETE CASCADE` | Regional city location |
| `visit_date` | `date` | `NOT NULL` | Scheduled regional acceptance date |
| `start_time` | `text` | `NOT NULL DEFAULT '09:00'` | Opening time (`HH:MM`) |
| `end_time` | `text` | `NOT NULL DEFAULT '16:00'` | Closing time (`HH:MM`) |
| `notes` | `jsonb` | `NULL` (`LocalizedText`) | Optional venue/note for that visit |
| `is_open_for_requests` | `boolean` | `NOT NULL DEFAULT true` | Allows closing a fully booked date |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `uniqueIndex('regional_visit_loc_date_uidx').on(t.locationId, t.visitDate)`, `index('regional_visit_upcoming_idx').on(t.visitDate, t.isOpenForRequests)`.

---

#### 13. `appointment_requests`
Stores 20-second patient appointment requests with encrypted contact details, single-use Step 2 intake linking token hash, retention deadline, and zero-refactor Phase 2 columns.

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `reference_code` | `text` | `NOT NULL UNIQUE` | Human-readable code (e.g., `PRV-482910`) |
| `consultation_type` | `consultation_type` | `NOT NULL` | `'in_clinic'`, `'regional'`, or `'online'` |
| `location_id` | `uuid` | `NOT NULL FK -> practice_locations.id ON DELETE RESTRICT` | Selected clinic or regional city |
| `specialty_id` | `uuid` | `NULL FK -> specialties.id ON DELETE SET NULL` | Optional specialty interest |
| `regional_visit_date_id` | `uuid` | `NULL FK -> regional_visit_dates.id ON DELETE SET NULL` | Linked regional date if chosen |
| `preferred_date` | `date` | `NOT NULL` | Patient's requested date |
| `preferred_time_window` | `time_window` | `NOT NULL` | `'morning'`, `'midday'`, `'afternoon'`, or `'any'` |
| `patient_name_enc` | `text` | `NOT NULL` | **AES-256-GCM** encrypted patient full name |
| `patient_phone_enc` | `text` | `NOT NULL` | **AES-256-GCM** encrypted phone number |
| `patient_phone_hmac` | `text` | `NOT NULL` | HMAC-SHA256 blind index of normalized E.164 phone |
| `patient_locale` | `text` | `NOT NULL DEFAULT 'az'` | Locale active at submission (`az`, `ru`, `en`) |
| `intake_link_token_hash` | `text` | `NULL UNIQUE` | SHA-256 hash of single-use Step 2 intake token; nulled on consumption |
| `intake_link_expires_at` | `timestamptz` | `NULL` | 2-hour expiry window for Step 2 automatic linking |
| `status` | `appointment_status` | `NOT NULL DEFAULT 'pending'` | Workflow state |
| `slot_id` | `uuid` | `NULL` | **Phase 2 hook:** FK to future `appointment_slots` table |
| `confirmed_start_at` | `timestamptz` | `NULL` | **Phase 2 hook:** Confirmed appointment start |
| `confirmed_end_at` | `timestamptz` | `NULL` | **Phase 2 hook:** Confirmed appointment end |
| `practitioner_id` | `uuid` | `NULL` | **Phase 2 hook:** Multi-doctor Clinic Suite extension |
| `retention_expires_at` | `timestamptz` | `NOT NULL` | Data minimization deadline (`created_at + 180d` default) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Submission timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `uniqueIndex('appt_ref_uidx').on(t.referenceCode)`, `index('appt_status_date_idx').on(t.status, t.preferredDate)`, `index('appt_phone_hmac_idx').on(t.patientPhoneHmac)`, `index('appt_retention_idx').on(t.retentionExpiresAt)`.

---

### 4.3 Domain C — Optional Pre-Visit Intake & AI Clinical Decision Support (`intake` + `ai-assist`)

#### 14. `intake_submissions`
Stores encrypted optional pre-visit questionnaires submitted either after booking (`post_booking`) or independently (`/intake` `standalone`).

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `appointment_request_id` | `uuid` | `NULL UNIQUE FK -> appointment_requests.id ON DELETE SET NULL` | Auto-linked appointment (1:1 optional) |
| `source` | `intake_source` | `NOT NULL` | `'post_booking'` or `'standalone'` |
| `specialty_slug` | `text` | `NOT NULL` | Target specialty context (e.g., `dermatologiya`) |
| `schema_version` | `text` | `NOT NULL` | JSON intake schema version (e.g., `dermatology-v1`) |
| `submission_locale` | `text` | `NOT NULL DEFAULT 'az'` | Locale in which patient completed the form |
| `reference_code_provided` | `text` | `NULL` | Optional reference code entered on standalone `/intake` |
| `patient_name_enc` | `text` | `NULL` | **AES-256-GCM** encrypted name (standalone flow only) |
| `patient_phone_enc` | `text` | `NULL` | **AES-256-GCM** encrypted phone (standalone flow only) |
| `patient_phone_hmac` | `text` | `NULL` | HMAC-SHA256 blind index for matching phone/WhatsApp visits |
| `answers_enc` | `text` | `NOT NULL` | **AES-256-GCM** encrypted structured questionnaire JSON |
| `consent_version` | `text` | `NOT NULL` | Accepted legal notice version (e.g., `2026-12-v1`) |
| `consent_accepted_at` | `timestamptz` | `NOT NULL` | Exact timestamp of explicit consent |
| `consent_locale` | `text` | `NOT NULL` | Locale in which consent notice was displayed |
| `consent_ip_hmac` | `text` | `NOT NULL` | HMAC-SHA256 hash of requester IP (zero raw IP storage) |
| `retention_expires_at` | `timestamptz` | `NOT NULL` | Data minimization deadline (`created_at + 180d` default) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Submission timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `uniqueIndex('intake_appt_uidx').on(t.appointmentRequestId)`, `index('intake_phone_hmac_idx').on(t.patientPhoneHmac)`, `index('intake_retention_idx').on(t.retentionExpiresAt)`.

---

#### 15. `ai_assessments`
Clinician-only encrypted AI clinical briefs generated asynchronously from PII-stripped clinical snapshots. **Never queried by any public route or patient component.**

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK defaultRandom()` | Stable identifier |
| `intake_submission_id` | `uuid` | `NOT NULL UNIQUE FK -> intake_submissions.id ON DELETE CASCADE` | 1:1 parent intake record |
| `status` | `ai_assessment_status` | `NOT NULL DEFAULT 'queued'` | Async lifecycle state |
| `provider` | `ai_provider` | `NOT NULL` | Provider used (`gemini`, `groq`, `ollama`, `disabled`) |
| `model_name` | `text` | `NULL` | Concrete model identifier (e.g., `gemini-2.5-flash`, `medgemma:4b`) |
| `output_locale` | `text` | `NOT NULL DEFAULT 'az'` | Matches `site-config.doctorWorkingLocale` |
| `prompt_version` | `text` | `NOT NULL` | Clinical prompt template version (e.g., `clinical-brief-v1`) |
| `brief_enc` | `text` | `NULL` | **AES-256-GCM** encrypted Zod-validated `ClinicalBrief` JSON |
| `red_flag_count` | `smallint` | `NOT NULL DEFAULT 0` | Non-PII warning counter for CLI / Phase 2 `/admin` priority sorting |
| `error_code` | `text` | `NULL` | Sanitized failure code (`TIMEOUT`, `RATE_LIMITED`, `INVALID_JSON`, `PII_GUARD_ABORT`, `PROVIDER_ERROR`) |
| `attempt_count` | `smallint` | `NOT NULL DEFAULT 0` | Number of execution attempts |
| `latency_ms` | `integer` | `NULL` | Upstream model response time |
| `completed_at` | `timestamptz` | `NULL` | Completion timestamp |
| `retention_expires_at` | `timestamptz` | `NOT NULL` | Synchronized with parent `intake_submissions.retention_expires_at` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

- **Indexes:** `uniqueIndex('ai_assessment_intake_uidx').on(t.intakeSubmissionId)`, `index('ai_assessment_status_idx').on(t.status, t.createdAt)`, `index('ai_assessment_retention_idx').on(t.retentionExpiresAt)`.

---

### 4.4 Domain D — Security Infrastructure (`security`)

#### 16. `rate_limit_buckets`
PostgreSQL-backed fixed-window rate limiter avoiding Redis lock-in while surviving container restarts and serverless scaling ([ADR-0006](./ADR/0006-portable-node-postgres-and-db-rate-limiting.md)).

| Column | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `bucket_key` | `text` | `PK` | Composite key: `<endpoint>:<ip_hmac>:<window_epoch>` |
| `hit_count` | `integer` | `NOT NULL DEFAULT 1` | Atomic incremented counter |
| `window_expires_at` | `timestamptz` | `NOT NULL` | Bucket expiration timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last hit timestamp |

- **Index:** `index('rate_limit_expires_idx').on(t.windowExpiresAt)`.
- **Atomic Increment Query:**
  ```sql
  INSERT INTO rate_limit_buckets (bucket_key, hit_count, window_expires_at, updated_at)
  VALUES ($1, 1, $2, NOW())
  ON CONFLICT (bucket_key)
  DO UPDATE SET
    hit_count = rate_limit_buckets.hit_count + 1,
    updated_at = NOW()
  RETURNING hit_count;
  ```

---

## 5. AAD Binding & Data Retention Invariants

1. **Row-Bound Encryption AAD:** Every encrypted column binds its exact coordinates into AES-256-GCM AAD:
   - `appointment_requests:<id>:patient_name_enc`
   - `appointment_requests:<id>:patient_phone_enc`
   - `intake_submissions:<id>:patient_name_enc`
   - `intake_submissions:<id>:patient_phone_enc`
   - `intake_submissions:<id>:answers_enc`
   - `ai_assessments:<id>:brief_enc`
   Because `id` is generated in application code via `crypto.randomUUID()` before encryption, AAD binds cleanly in a single `INSERT` without needing a follow-up `UPDATE`.
2. **Retention Purge Order:** `scripts/clinic-purge-expired.ts` deletes expired rows in safe FK order (`ai_assessments` → `intake_submissions` → `appointment_requests` → expired `rate_limit_buckets`) inside a single transaction and logs deleted row counts only (zero PII).
3. **Seed Idempotency:** `src/lib/db/seed.ts` uses `onConflictDoUpdate` on natural unique slugs so repeated runs safely refresh clinical catalog data without ever deleting or mutating patient `appointment_requests`, `intake_submissions`, or `ai_assessments`.
