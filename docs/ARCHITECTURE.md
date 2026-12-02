# System Architecture — Specialist Clinic Golden Blueprint

> **Pilot Deployment:** Dr. Pərviz Dadaşov — Dermatologist, Baku, Azerbaijan (`dermatoloqparviz.az`)
> **Scope:** Phase 1 Public Clinical Showcase, Frictionless Appointment Requests, Optional Pre-Visit Intake, and Clinician-Only AI Decision Support
> **Vocabulary:** Domain terms follow [GLOSSARY.md](../GLOSSARY.md). Module boundaries follow the deep-module vocabulary (_Module_, _Interface_, _Implementation_, _Seam_, _Adapter_, _Depth_).

---

## 1. Architectural Vision & Golden Blueprint Model

This repository is a **single-tenant Golden Blueprint**: an isolated, production-hardened personal clinic application designed to be cloned per physician, each with its own domain, environment secrets, encryption key, and standalone PostgreSQL database (see [ADR-0001](./ADR/0001-single-tenant-golden-blueprint.md)).

### Cloning a New Specialist Clinic (Zero Core Refactoring)

Launching a new physician in a different branch (e.g., Cardiology, ENT, Ophthalmology) requires editing only four configuration surfaces:

1. **Practice configuration:** `src/modules/site-config/clinic.config.ts` (physician identity, clinic address/phones, feature flags, retention horizon, working locale, disclaimers, palette brand token override if desired).
2. **Branch intake schema:** `src/modules/intake/schemas/<specialty>.schema.json` (JSON-defined multi-step clinical questionnaire and specialty-specific red-flag context).
3. **Seed catalog & media:** `src/lib/db/seed/<clinic>.seed.ts` and `public/media/<clinic>/` (localized clinical entities and photography).
4. **Environment secrets:** `.env` (`DATABASE_URL`, `CLINIC_ENCRYPTION_KEY`, `CLINIC_HMAC_SECRET`, Turnstile keys, `AI_PROVIDER` + free-tier API key or Ollama URL).

Core routing, encryption, rate limiting, PII stripping, AI orchestration, and Plug-and-Play section rendering remain untouched.

---

## 2. Technology Stack & Runtime Topology

| Layer                         | Choice                                                                         | Notes                                                                                                                                                         |
| :---------------------------- | :----------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Framework**                 | Next.js 16 (App Router + Turbopack)                                            | `output: "standalone"`, `src/proxy.ts` (replaces deprecated `middleware.ts`), `after()` from `next/server`                                                    |
| **Language**                  | TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)                  | End-to-end typed interfaces + runtime Zod validation at every external boundary                                                                               |
| **Styling & UI**              | Tailwind CSS v4 + shadcn/ui (Radix primitives)                                 | Strict Swiss Clinical White token architecture defined in [DESIGN.md](../DESIGN.md)                                                                           |
| **Localization**              | `next-intl` + PostgreSQL JSONB `{ az, ru, en }`                                | Default locale `az`, full `ru` and `en` support with deterministic `az` fallback ([ADR-0005](./ADR/0005-jsonb-localized-clinical-content.md))                 |
| **Database**                  | PostgreSQL 16+ + Drizzle ORM (`drizzle-orm/node-postgres`, `pg.Pool`)          | Portable across local Docker Compose, VPS/Coolify, and managed Postgres ([ADR-0006](./ADR/0006-portable-node-postgres-and-db-rate-limiting.md))               |
| **Validation & Security**     | Zod, Cloudflare Turnstile, PostgreSQL rate limiter, AES-256-GCM                | Zero external Redis requirement; strict CSP/HSTS headers                                                                                                      |
| **AI Decision Support**       | Provider-agnostic adapters (`gemini`, `groq`, `ollama`, `disabled`)            | Non-blocking `after()`, structural PII stripping, clinician-only encrypted storage ([ADR-0004](./ADR/0004-async-pii-stripped-provider-agnostic-ai-assist.md)) |
| **Package Manager & Testing** | `npm`, Vitest (unit/integration), Playwright (real browser E2E + visual audit) | Verified against Node v24.13.1 + Docker Compose PostgreSQL                                                                                                    |

### Deployment Topology

```mermaid
flowchart LR
    Patient["Patient Browser (Desktop / Mobile)"] -->|HTTPS + CSP/HSTS| Proxy["Next.js 16 src/proxy.ts (next-intl locale routing)"]
    Proxy --> Pages["App Router Server Components (az / ru / en)"]
    Proxy --> Api["Route Handlers (/api/appointments, /api/intake, /api/health)"]

    Api -->|Verify token| Turnstile["Cloudflare Turnstile"]
    Api -->|Atomic check| RateLimit["PostgreSQL rate_limit_buckets"]
    Api -->|AES-256-GCM + Drizzle| PG[("Isolated Clinic PostgreSQL")]
    Pages -->|Read published catalog| PG

    Api -.->|"next/server after() non-blocking"| Stripper["PII Stripper (Allowlist DTO + Regex Scrub)"]
    Stripper -->|"Anonymized Clinical Snapshot ONLY"| AISeam["AIProviderAdapter Seam"]
    AISeam --> Gemini["Gemini Flash Free Tier"]
    AISeam --> Groq["Groq Free Tier"]
    AISeam --> Ollama["Local Ollama (medgemma:4b)"]
    AISeam -.->|"Encrypted Clinical Brief"| PG

    Doctor["Authorized Physician / Staff (Phase 1)"] -->|"npm run clinic:inspect (local/SSH)"| CLI["CLI Decrypt & Inspection Tool"]
    CLI -->|"Read + Decrypt via CLINIC_ENCRYPTION_KEY"| PG
```

---

## 3. Repository Structure

```text
/
├── DESIGN.md                         # Swiss Clinical White design system (9-section standard)
├── GLOSSARY.md                       # Canonical domain language
├── docker-compose.yml                # Local PostgreSQL 16 (+ optional Ollama profile)
├── Dockerfile                        # Portable standalone Next.js 16 production build
├── drizzle.config.ts                 # Drizzle Kit config targeting PostgreSQL
├── next.config.ts                    # standalone output, next-intl plugin, CSP/HSTS headers, image config
├── messages/
│   ├── az.json                       # Azerbaijani UI strings (default, corrected spelling)
│   ├── ru.json                       # Russian UI strings
│   └── en.json                       # English UI strings
├── docs/
│   ├── ARCHITECTURE.md               # This document
│   ├── DATABASE_SCHEMA.md            # Complete PostgreSQL / Drizzle table & constraint spec
│   ├── TICKETS.md                    # Ordered Phase 1 implementation tickets
│   └── ADR/                          # 0001–0007 architectural decision records
├── scripts/
│   ├── clinic-inspect.ts             # Phase 1 authorized CLI to list & decrypt bookings/intakes/AI briefs
│   ├── clinic-purge-expired.ts       # Retention policy cleanup (deletes records past retention_expires_at)
│   └── clinic-retry-ai.ts            # Re-run failed/skipped AI assessments from CLI
├── public/
│   └── media/
│       └── pilot/                    # Clean placeholder/licensed clinical imagery (doctor portrait, clinic, devices, demo cases)
└── src/
    ├── proxy.ts                      # Next.js 16 locale routing proxy (next-intl)
    ├── i18n/
    │   ├── routing.ts                # Locale definitions: ['az', 'ru', 'en'], defaultLocale: 'az'
    │   ├── request.ts                # next-intl request config
    │   └── navigation.ts             # Locale-aware Link, redirect, usePathname, useRouter
    ├── app/
    │   ├── layout.tsx                # Root font variables (Source Serif 4, IBM Plex Sans, IBM Plex Mono)
    │   ├── globals.css               # Tailwind v4 @import + 3-layer design tokens
    │   ├── sitemap.ts                # Multilingual dynamic sitemap (az/ru/en + specialties + articles)
    │   ├── robots.ts                 # Search indexing rules (disallow /api/*, allow public showcase)
    │   ├── [locale]/
    │   │   ├── layout.tsx            # Locale shell: Header, Footer, Mobile Sticky Action Bar, JSON-LD Physician graph
    │   │   ├── page.tsx              # Home page (Plug-and-Play alternating surface bands)
    │   │   ├── about/page.tsx        # Career timeline, credentials lightbox, intro video, searchable condition/procedure guide
    │   │   ├── specialties/
    │   │   │   ├── page.tsx          # All 6 specialties index
    │   │   │   └── [slug]/page.tsx   # Specialty detail + FAQ + JSON-LD + pre-filled intake shortcut + medical disclaimer
    │   │   ├── cases/page.tsx        # Feature-flagged Before/After showcase (mandatory Reveal Gate)
    │   │   ├── guides/
    │   │   │   ├── page.tsx          # Patient Guides (articles) & Media Appearances (TV/YouTube)
    │   │   │   └── [slug]/page.tsx   # Article detail + JSON-LD Article + medical disclaimer
    │   │   ├── book/page.tsx         # Qəbula yazılın: 2-column booking form + sticky clinic reassurance panel + Step 2 Optional Intake invitation
    │   │   ├── intake/page.tsx       # Standalone /intake multi-step pre-visit questionnaire
    │   │   ├── contact/page.tsx      # Multi-location schedule (Baku + Regional visits), map, direct contact
    │   │   └── privacy/page.tsx      # Versioned consent, data minimization, and medical disclaimer notice
    │   └── api/
    │       ├── health/route.ts       # Lightweight DB connectivity probe (no secrets/PII)
    │       ├── appointments/route.ts # POST: Turnstile -> PG Rate Limit -> Zod -> Encrypt -> Persist -> Notify stub
    │       └── intake/route.ts       # POST: Turnstile -> PG Rate Limit -> Zod -> Link -> Encrypt -> Persist -> after(AI)
    ├── components/
    │   ├── ui/                       # shadcn/ui primitives styled strictly to DESIGN.md tokens
    │   ├── layout/                   # SiteHeader, SiteFooter, MobileStickyBar, LocaleSwitcher, SurfaceBand
    │   ├── showcase/                 # Hero, FirstVisitSteps, SpecialtyGrid, RegionalScheduleSummary, DeviceShowcase, ReviewSummary, BeforeAfterCard (with Reveal Gate), CredentialLightbox, ConditionGuideSearch, MedicalDisclaimer
    │   └── forms/                    # QuickBookingForm, PostBookingConfirmation, MultiStepIntakeForm, TurnstileField
    ├── lib/
    │   ├── env.ts                    # Zod-validated server/public environment parser (fail-loud on startup)
    │   ├── db/
    │   │   ├── client.ts             # Singleton pg.Pool + drizzle({ client: pool, schema })
    │   │   ├── schema.ts             # Complete Drizzle PostgreSQL schema (all 16 tables)
    │   │   ├── types.ts              # LocalizedText, LocalizedStringArray, FaqItem Zod schemas + TS types
    │   │   └── seed.ts               # Idempotent pilot seed script (Dr. Pərviz Dadaşov, corrected AZ/RU/EN)
    │   ├── crypto/
    │   │   ├── aes-gcm.ts            # AES-256-GCM encrypt/decrypt with key versioning & AAD binding
    │   │   └── blind-index.ts        # HMAC-SHA256 normalized phone & IP hashing
    │   ├── security/
    │   │   ├── rate-limit.ts         # PostgreSQL atomic fixed-window rate limiter
    │   │   ├── turnstile.ts          # Cloudflare Turnstile siteverify adapter
    │   │   ├── origin-check.ts       # Strict Origin / Host check for mutating POST endpoints
    │   │   └── headers.ts            # Strict CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy
    │   ├── i18n/
    │   │   └── localize.ts           # resolveLocalized(value, locale, fallback = 'az')
    │   └── seo/
    │       └── json-ld.ts            # Physician, MedicalClinic, MedicalWebPage, FAQPage, Article JSON-LD builders
    └── modules/                      # Deep Modules (strict public index.ts interface per module)
        ├── site-config/
        ├── clinical-cms/
        ├── scheduling/
        ├── intake/
        ├── ai-assist/
        └── notifications/
```

---

## 4. Deep Module Contracts (`src/modules/`)

Each module in `src/modules/<name>/` exposes a minimal public **Interface** via `index.ts` and hides internal **Implementation** details behind clean **Seams**. Callers (App Router pages, Route Handlers, CLI scripts) import exclusively from `@/modules/<name>`—never reaching into internal files.

### 4.1 `src/modules/site-config`

Single source of truth for clinic identity, Plug-and-Play feature flags, legal policies, and locale defaults. Validated at import time with Zod so misconfigured clones fail loudly.

- **Public Interface (`index.ts`):**
  - `getSiteConfig(): SiteConfig` — Returns validated immutable clinic configuration.
  - `isSectionEnabled(flag: FeatureFlagKey, itemCount: number): boolean` — Returns `Boolean(config.features[flag] && itemCount > 0)` ([ADR-0007](./ADR/0007-plug-and-play-sections-and-ethical-before-after-gate.md)).
  - `getRetentionDeadline(from?: Date): Date` — Computes `from + config.retention.defaultDays` (`180` days default).
  - `getPilotDefaults()` — Pilot config constants (Məlhəm Beynəlxalq Hospital — Nakhchivanski 433, Baku, Nizami, AZ1118; Tel `(077) 712 22 71`; Email `info@dermatoloqparviz.az`; `doctorWorkingLocale: 'az'`; `enableBeforeAfter: false`; `enableOnlineConsultation: false`; `enableDevices: true`; `enableReviews: true`; `enableCertificates: true`; `enableRegionalSchedule: true`; `enableAiAssist: true`).

### 4.2 `src/modules/clinical-cms`

Deep read-model module encapsulating all localized clinical queries, fallback resolution, search filtering, and Plug-and-Play empty-state protection.

- **Public Interface (`index.ts`):**
  - `getHomeShowcaseData(locale: Locale): Promise<HomeShowcaseDTO>` — Single batched server call returning specialties, devices (if enabled), reviews + aggregate rating summary (if enabled), featured before/after cases (only consented + published, if enabled), featured articles, regional schedule summary, and preparation FAQs.
  - `getAboutProfileData(locale: Locale): Promise<AboutProfileDTO>` — Career milestones, credentials gallery (grouped by kind), intro video metadata, and full condition/procedure catalog for interactive search.
  - `getSpecialtyBySlug(slug: string, locale: Locale): Promise<SpecialtyDetailDTO | null>` — Full specialty copy, related conditions/procedures, FAQs, linked intake schema slug, SEO metadata, and medical disclaimer.
  - `getBeforeAfterGallery(locale: Locale): Promise<BeforeAfterGalleryDTO>` — Returns `{ enabled: boolean, cases: BeforeAfterCaseDTO[] }`; strictly filters `is_published = true AND patient_consent_documented = true`.
  - `getGuidesAndMedia(locale: Locale): Promise<GuidesAndMediaDTO>` — Published patient guides and TV/YouTube media appearances.
  - `getArticleBySlug(slug: string, locale: Locale): Promise<ArticleDetailDTO | null>` — Single guide with related specialty and medical disclaimer.
  - `listActiveSpecialties(locale: Locale): Promise<SpecialtySummaryDTO[]>` — Lightweight list for navigation, booking form dropdown, and sitemap.
- **Internal Seams:** Drizzle query repository (`repository.ts`) accepts `db` instance so integration tests run against an isolated test DB.
- **Read Caching:** Every public read above (and `scheduling.getSchedulingOptions`) is wrapped with Next.js `unstable_cache` (`revalidate: 300`, tags `clinical-cms` / `scheduling-options`; see `src/lib/cache/public-read-cache.ts`). The cached path is used only when callers pass no overrides; injecting `db` / `config` / `now` (tests, scripts) bypasses the cache. Invalidate with `revalidateTag('clinical-cms')`.
- **Production start:** `npm run build && npm run start:prod` (`scripts/start-prod.mjs`) copies `.next/static` and `public` into `.next/standalone` and runs `node .next/standalone/server.js`.

### 4.3 `src/modules/scheduling`

Owns multi-location clinic schedules, regional visit calendar resolution, and frictionless 20-second Appointment Request intake.

- **Public Interface (`index.ts`):**
  - `getSchedulingOptions(locale: Locale, now?: Date): Promise<SchedulingOptionsDTO>` — Returns active consultation types (respecting `enableOnlineConsultation`), active practice locations, Baku weekday rules (`09:00–16:00`), and upcoming open `regional_visit_dates` per city (Lənkəran, Şəki, Gəncə, Salyan) with weekend rule fallback metadata (`Saturday: Lənkəran / Şəki`, `Sunday: Gəncə / Salyan`).
  - `createAppointmentRequest(input: unknown, context: RequestSecurityContext, deps?: SchedulingDeps): Promise<AppointmentCreatedDTO>`
    - Validates payload with Zod (`patientName`, `patientPhone`, `consultationType`, `locationId`, `specialtyId?`, `preferredDate`, `preferredTimeWindow`, `locale`, `turnstileToken`).
    - Rejects disabled consultation types (e.g., `online` when `enableOnlineConsultation === false`).
    - Validates date is not in the past and aligns with location rules (Baku: Mon–Fri; Regional: matches an open `regional_visit_date` or city's weekend day when fallback applies).
    - Generates unique human-readable `referenceCode` (e.g., `PRV-482910`) and single-use `intakeLinkToken` (stored hashed with 2h TTL).
    - Encrypts `patientName` and `patientPhone` with AES-256-GCM (AAD bound to `appointment_requests:<id>:<col>`) and computes `patientPhoneHmac`.
    - Sets `retention_expires_at` via `site-config`.
    - Calls `notifications.notifyNewAppointmentRequest(...)` with PII-minimal metadata (`referenceCode`, `consultationType`, `locationSlug`, `preferredDate`).
    - Returns `{ referenceCode, intakeLinkToken, intakeLinkExpiresAt, summary }` — **never** exposes internal DB encryption metadata.
- **Phase 2 Extension Seam:** `appointment_requests` reserves nullable `slot_id`, `confirmed_start_at`, `confirmed_end_at`, and `practitioner_id` for zero-refactor live slot locking and multi-doctor expansion.

### 4.4 `src/modules/intake`

Owns branch-configurable JSON intake schemas, versioned explicit consent, encrypted storage, secure Step 1 → Step 2 linking, and standalone `/intake` submission.

- **Public Interface (`index.ts`):**
  - `getIntakeSchema(specialtySlug?: string): IntakeSchemaDefinition` — Loads and caches the branch-specific JSON schema (pilot: `dermatology-v1`, with specialty-tailored step emphasis for Trixologiya, Venerologiya, Dermatocərrahiyyə, Lazer, Kosmetologiya).
  - `validateIntakeLinkToken(token: string): Promise<LinkedAppointmentSummary | null>` — Verifies SHA-256 token hash and expiry without revealing patient PII (returns only non-PII `referenceCode`, `locationName`, `preferredDate`, `specialtySlug`).
  - `submitPreVisitIntake(input: unknown, context: RequestSecurityContext, deps?: IntakeDeps): Promise<IntakeSubmittedDTO>`
    - Validates explicit consent (`consentAccepted === true` and `consentVersion === siteConfig.consent.currentVersion`).
    - Validates dynamic answers against the active JSON intake schema.
    - If `intakeLinkToken` is supplied (Step 2 flow): atomically verifies, links `appointment_request_id`, and clears `intake_link_token_hash` (single-use consumption) inside a PostgreSQL transaction.
    - If standalone (`/intake` flow): requires minimal linking fields (`patientName`, `patientPhone`, optional `referenceCodeProvided`), encrypted via AES-256-GCM + `patient_phone_hmac` blind index.
    - Encrypts the full clinical answers payload (`answers_enc`) with AES-256-GCM + record AAD.
    - Creates a corresponding `ai_assessments` row in status `queued` (or `skipped` if AI feature flag is disabled / no provider credentials exist).
    - Returns `{ intakeId, status: 'received', aiQueued: boolean, sanitizedSnapshotForAsyncJob }`.
- **Critical Security Invariant:** `submitPreVisitIntake` **never** returns AI clinical output, decrypted answers, or PII in its response.

### 4.5 `src/modules/ai-assist`

Provider-agnostic, structurally PII-stripped clinician decision support engine.

- **Internal Seam (`AIProviderAdapter`):**
  ```typescript
  export interface AIProviderAdapter {
    readonly provider: 'gemini' | 'groq' | 'ollama' | 'disabled';
    readonly modelName: string;
    generateClinicalBrief(
      snapshot: AnonymizedClinicalSnapshot,
      options: { outputLocale: Locale; signal: AbortSignal }
    ): Promise<ClinicalBrief>;
  }
  ```
- **Adapters (selected via `.env` `AI_PROVIDER` + `site-config.features.enableAiAssist`):**
  - `GeminiFlashAdapter` — Default pilot provider using Gemini Flash Free Tier REST endpoint (`responseMimeType: "application/json"`). Auto-degrades to `DisabledAdapter` if `GEMINI_API_KEY` is empty.
  - `GroqAdapter` — OpenAI-compatible Groq Free Tier endpoint (`llama-3.3-70b-versatile` or configurable `GROQ_MODEL`).
  - `OllamaAdapter` — Local/private HTTP call to `OLLAMA_BASE_URL` (default `http://localhost:11434`, model `medgemma:4b`) with strict SSRF host validation.
  - `DisabledAdapter` — No-op adapter transitioning assessment status cleanly to `skipped`.
- **Mandatory Structural PII Stripping Layer (`stripPiiForClinicalAnalysis`):**
  - Pure, heavily unit-tested function that takes raw intake answers and builds a **brand-new allowlisted** `AnonymizedClinicalSnapshot` object.
  - **Allowlisted fields ONLY:** `specialtySlug`, `ageBand` (e.g., `'18-29'`, `'30-44'`, `'45-59'`, `'60+'` — never exact DOB), `sexAtBirth`, `chiefComplaintCategory`, `affectedAreas[]`, `symptomDuration`, `symptomSeverity` (`1-10`), `symptomProgression`, `allergies[]`, `currentMedications[]`, `priorTreatments[]`, `comorbidityFlags[]`, `clinicalNotesScrubbed`.
  - **Free-text scrubber:** Applies deterministic regex redaction on `clinicalNotesScrubbed` to replace accidental emails, phone numbers (`+994...`, `0xx...`, 7+ digit sequences), national IDs, URLs, and `@handles` with `[REDACTED]`.
  - **Runtime assertion guard:** Before any outbound HTTP request leaves `ai-assist`, an assertion verifies no known patient name/phone/email substring appears in the serialized prompt payload; if detected, aborts and logs a sanitized security event.
- **Strict Zod Output Contract (`ClinicalBriefSchema`):**
  ```typescript
  export const ClinicalBriefSchema = z.object({
    clinicalSummary: z.string().min(20).max(1200),
    differentialConsiderations: z
      .array(
        z.object({
          condition: z.string().min(2).max(160),
          rationale: z.string().min(10).max(400),
          likelihoodBand: z.enum(['primary_consideration', 'secondary_consideration', 'rule_out']),
        })
      )
      .min(1)
      .max(6),
    redFlags: z
      .array(
        z.object({
          finding: z.string().min(5).max(200),
          urgency: z.enum(['urgent_same_day', 'priority_review', 'monitor']),
          reason: z.string().min(10).max(300),
        })
      )
      .max(6),
    suggestedFollowUpQuestions: z.array(z.string().min(5).max(240)).min(2).max(8),
    mandatoryDisclaimer: z.string().min(10),
  });
  ```
  The system unconditionally overwrites/enforces `mandatoryDisclaimer` in `site-config.doctorWorkingLocale` (`az`: _"Tibbi diaqnoz deyil; yalnız həkimin müayinəöncəsi ilkin qiymətləndirmə dəstəyidir."_) so a hallucinating model can never omit the legal notice.
- **Public Interface (`index.ts`):**
  - `processIntakeAssessmentAsync(intakeSubmissionId: string, snapshot: AnonymizedClinicalSnapshot): Promise<void>` — Invoked inside Next.js `after()` in `POST /api/intake`. Transitions `ai_assessments` (`queued -> processing -> completed | failed | skipped`), enforces a 12-second `AbortController` timeout, encrypts the validated JSON brief (`brief_enc`), extracts `red_flag_count`, and catches all errors so background failures never crash the server process.

### 4.6 `src/modules/notifications`

Clean outbound notification seam designed to keep Phase 1 completely free of Telegram and premature SMTP/SMS coupling while allowing drop-in Phase 2 Email/SMS adapters.

- **Seam (`NotificationAdapter`):**
  - `notifyNewAppointmentRequest(event: AppointmentCreatedNotificationEvent): Promise<void>` — Receives non-PII metadata only (`referenceCode`, `consultationType`, `locationSlug`, `preferredDate`, `preferredTimeWindow`).
  - `notifyNewIntakeSubmission(event: IntakeSubmittedNotificationEvent): Promise<void>` — Receives non-PII metadata only (`intakeId`, `linkedReferenceCode?`, `specialtySlug`, `source`).
- **Phase 1 Adapter:** `ConsoleAuditNotificationAdapter` — Emits structured JSON server log entries with zero PII.
- **Explicit Exclusion:** No Telegram Bot API integration, credentials, or adapters anywhere in the repository.

---

## 5. End-to-End Request & Data Flows

### 5.1 Two-Step Booking & Optional Pre-Visit Intake with Async AI Assist

```mermaid
sequenceDiagram
    autonumber
    participant P as "Patient Browser"
    participant API as "Next.js Route Handlers"
    participant SEC as "Turnstile + PG Rate Limiter"
    participant DB as "PostgreSQL (Encrypted)"
    participant AI as "AI Assist (after())"
    participant LLM as "Gemini / Groq / Ollama"

    P->>API: POST /api/appointments (name, phone, location, date, window, turnstile)
    API->>SEC: Verify origin + Turnstile + PG rate limit
    SEC-->>API: Allowed
    API->>DB: Encrypt PII (AES-256-GCM) & insert appointment_request (status=pending)
    DB-->>API: Saved (referenceCode, hashed intakeLinkToken)
    API-->>P: 201 Created { referenceCode, intakeLinkToken } (< 250ms)

    Note over P: Confirmation screen invites optional 2-min Pre-Visit Intake (patient may exit safely)

    opt Patient chooses to complete Pre-Visit Intake
        P->>API: POST /api/intake (intakeLinkToken, clinical answers, consentVersion, turnstile)
        API->>SEC: Verify origin + Turnstile + PG rate limit
        API->>DB: Tx: verify/consume link token, encrypt answers_enc, insert intake_submissions + ai_assessments(queued)
        API-->>P: 201 Created { status: "received" } (NEVER contains AI output)
        API--)AI: next/server after() -> processIntakeAssessmentAsync(id, strippedSnapshot)
        AI->>AI: stripPiiForClinicalAnalysis() + zero-PII guard assertion
        AI->>LLM: Send AnonymizedClinicalSnapshot (12s timeout, outputLocale="az")
        LLM-->>AI: Structured JSON
        AI->>AI: Validate ClinicalBriefSchema + enforce mandatoryDisclaimer
        AI->>DB: Encrypt brief_enc (AES-256-GCM) & update ai_assessments(completed)
    end
```

### 5.2 Plug-and-Play Section Rhythm Engine

Home and subpages assemble active sections dynamically through an ordered descriptor array rather than hardcoded JSX blocks:

1. Each optional section declares `{ id, enabled: isSectionEnabled(flag, items.length), render }`.
2. Inactive sections are filtered out before layout rendering.
3. Remaining active sections are wrapped by `<SurfaceBand index={i}>` which alternates backgrounds deterministically (`i % 2 === 0 ? bg-canvas (#FFFFFF) : bg-surface-subtle (#F7F9FA)`).
4. Result: disabling any combination of Devices, Before/After, Verified Reviews, Certificates, or Regional Schedule produces **zero** empty headings, **zero** double-padding gaps, and **zero** adjacent identical-background bands.

---

## 6. Security & Privacy Architecture

### 6.1 Encryption Envelope Specification (`src/lib/crypto/aes-gcm.ts`)

- **Cipher:** AES-256-GCM (Node.js built-in `node:crypto`, zero third-party crypto libs).
- **Key source:** `CLINIC_ENCRYPTION_KEY` (base64-encoded 32-byte key) + `CLINIC_ENCRYPTION_KEY_ID` (default `k1`), with optional `CLINIC_ENCRYPTION_PREVIOUS_KEYS` JSON map for seamless decryption during key rotation.
- **IV:** Cryptographically random 12-byte (`96-bit`) IV generated fresh per encryption call.
- **AAD (Additional Authenticated Data):** `Buffer.from(\`${table}:${recordId}:${column}\`, 'utf8')` — prevents ciphertext swapping between rows or columns.
- **Wire format:** `v1:<kid>:<iv_b64url>:<authTag_b64url>:<ciphertext_b64url>`.

### 6.2 Blind Index (`src/lib/crypto/blind-index.ts`)

- Normalizes phone numbers to canonical digits (Azerbaijan local `077 712 22 71` → `+994777122271`), then computes `HMAC-SHA256(CLINIC_HMAC_SECRET, normalizedPhone)` hex digest.
- Used for matching standalone `/intake` records to appointment requests and for rate-limiting / consent IP hashing (`consent_ip_hmac`) without storing raw IPs or plaintext phones in queryable indexes.

### 6.3 HTTP Security Headers (`next.config.ts`)

- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (production)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`
- **Content-Security-Policy (strict):**
  - `default-src 'self'`
  - `script-src 'self' https://challenges.cloudflare.com` (+ Next.js nonce/hash strategy; `'unsafe-eval'` strictly forbidden in production)
  - `frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.google.com` (Turnstile, privacy-enhanced YouTube embeds, clinic map embed)
  - `img-src 'self' data: https:` (tightened to explicit origins if external CDN added)
  - `style-src 'self' 'unsafe-inline'` (required for Tailwind/Next inline styles)
  - `connect-src 'self' https://challenges.cloudflare.com`
  - `frame-ancestors 'none'`
  - `base-uri 'self'`
  - `form-action 'self'`

### 6.4 Public Endpoint Hardening

All mutating routes (`POST /api/appointments`, `POST /api/intake`) execute this exact middleware chain before business logic:

1. **Origin / Host verification** (`origin-check.ts`) — rejects cross-site forged POSTs.
2. **Body size cap** — rejects payloads > 32 KB (appointments) or > 64 KB (intake).
3. **PostgreSQL atomic rate limit** — e.g., `appointments`: 5 req / 15 min per IP hash; `intake`: 5 req / 15 min per IP hash; returns `429` with `Retry-After`.
4. **Cloudflare Turnstile verification** — server-side `siteverify` check (local test key bypass allowed strictly when `NODE_ENV !== 'production'` and explicitly enabled via `TURNSTILE_BYPASS_DEV=true`).
5. **Zod strict schema validation** — rejects unknown fields and malformed inputs with safe field-level localized error keys (no stack traces or internal details).

### 6.5 Phase 1 Authorized Clinician Operations (`scripts/`)

Until Phase 2 ships `/admin` + 2FA, authorized operators with server/local env access manage records via three audited CLI scripts:

- `npm run clinic:inspect` — Lists recent `appointment_requests`, decrypts linked `intake_submissions` and `ai_assessments` in terminal (or filters by `--ref PRV-482910` / `--red-flags`), clearly displaying the non-diagnostic disclaimer and any `failed` AI jobs.
- `npm run clinic:retry-ai -- --intake <uuid>` — Decrypts answers locally, re-runs PII stripping + `AIProviderAdapter`, and updates `ai_assessments`.
- `npm run clinic:purge-expired` — Hard-deletes `appointment_requests`, `intake_submissions`, `ai_assessments` where `retention_expires_at < NOW()`, and sweeps expired `rate_limit_buckets`.

---

## 7. Internationalization & SEO Architecture

- **Locale Strategy (`next-intl`):**
  - Supported locales: `['az', 'ru', 'en']`, `defaultLocale: 'az'`, `localePrefix: 'as-needed'` (so `/` serves `az`, `/ru/...` serves Russian, `/en/...` serves English — maximizing SEO equity for `dermatoloqparviz.az`).
  - `src/proxy.ts` delegates locale negotiation and routing to `createMiddleware(routing)`.
- **Multilingual Fallback:** `resolveLocalized(jsonb, locale)` returns `jsonb[locale]` if non-empty, otherwise falls back to `jsonb.az`.
- **Structured Data (JSON-LD):**
  - Site-wide layout: `Physician` + `MedicalClinic` (`Məlhəm Beynəlxalq Hospital`, address, phone, opening hours, 6 medical specialties).
  - Specialty pages (`/specialties/[slug]`): `MedicalWebPage` + `MedicalSpecialty` + `FAQPage` + `BreadcrumbList`.
  - Patient guides (`/guides/[slug]`): `MedicalWebPage` + `Article` + `BreadcrumbList`.
  - `hreflang` alternates (`az`, `ru`, `en`, `x-default`) on every public page via `generateMetadata`.

---

## 8. Phase 2 Zero-Refactor Compatibility Matrix

Phase 2 is explicitly **out of scope for Phase 1 implementation**, but every Phase 1 table and seam is pre-aligned so Phase 2 is strictly additive:

| Phase 2 Capability                  | Phase 1 Pre-Alignment                                                                                                                                                                 | Refactor Needed in Phase 2                                                                    |
| :---------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------- |
| **`/admin` Dashboard + Auth/2FA**   | Every CMS table has `is_published`, `sort_order`, `updated_at`; `ai_assessments` has non-PII `red_flag_count` and `status`; `appointment_requests` has full `appointment_status` enum | **Zero** — add `admin_users`, `admin_sessions`, `admin_audit_logs` tables and `/admin` routes |
| **Hard Calendar Slot Locking**      | `appointment_requests` already has nullable `slot_id`, `confirmed_start_at`, `confirmed_end_at`                                                                                       | **Zero** — add `appointment_slots` table + unique partial index on confirmed `slot_id`        |
| **Automated Email / SMS Reminders** | `src/modules/notifications` defines `NotificationAdapter` seam already invoked by `scheduling` and `intake`                                                                           | **Zero** — add Resend/SMTP + SMS adapters and reminder cron job                               |
| **Multi-Doctor Clinic Suite**       | `appointment_requests` already includes nullable `practitioner_id`                                                                                                                    | **Zero** — add `practitioners` table and optional join                                        |
| **Meta Pixel / GA4 Analytics**      | Strict CSP header config centralized in `src/lib/security/headers.ts` + feature flags in `site-config`                                                                                | **Zero** — add consent-gated analytics script loader behind feature flag                      |

---

## 9. Related Specifications

- **Complete Database & Drizzle Schema:** [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- **Design System & Token Architecture:** [DESIGN.md](../DESIGN.md)
- **Domain Glossary:** [GLOSSARY.md](../GLOSSARY.md)
- **Architectural Decisions:** [docs/ADR/](./ADR/)
- **Ordered Phase 1 Implementation Plan:** [TICKETS.md](./TICKETS.md)
