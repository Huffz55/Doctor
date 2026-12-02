# Phase 1 Implementation Plan & Ordered Tickets

> **For agentic workers:** Execute tickets strictly in order (`T-01` → `T-12`). Follow TDD (failing test → minimal passing implementation → refactor → verify) and commit atomically using conventional commits.
> **Language Contract:** All source code, comments, commit messages, and docs are in **English**. All patient-facing UI strings (`messages/{az,ru,en}.json`) and clinical seed data are in **Azerbaijani (`az`, default), Russian (`ru`), and English (`en`)**.

**Goal:** Deliver Phase 1 of the single-tenant Specialist Clinic Golden Blueprint, configured for live pilot Dr. Pərviz Dadaşov (`dermatoloqparviz.az`), complete with Swiss Clinical White showcase, Plug-and-Play sections, 20-second appointment requests, optional pre-visit intake, encrypted clinician-only AI decision support, and authorized Phase 1 CLI inspection tools.

**Architecture:** Isolated single-tenant Next.js 16 (App Router + Turbopack, `output: "standalone"`, `src/proxy.ts`) + PostgreSQL 16 (`node-postgres` + Drizzle ORM) organized into six deep modules (`site-config`, `clinical-cms`, `scheduling`, `intake`, `ai-assist`, `notifications`), AES-256-GCM application-layer encryption, PostgreSQL-backed rate limiting, and non-blocking `after()` AI orchestration.

**Tech Stack:** Next.js 16, React 19, TypeScript (strict), Tailwind CSS v4, shadcn/ui (Radix), `next-intl`, PostgreSQL 16, Drizzle ORM (`pg`), Zod, Cloudflare Turnstile, Vitest, Playwright, `npm`, Docker Compose.

**Specs:**
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [DESIGN.md](../DESIGN.md)
- [GLOSSARY.md](../GLOSSARY.md)
- [ADR 0001–0007](./ADR/)

---

## Global Constraints

- **Single-tenant isolation:** Zero `tenant_id` columns or multi-tenant routing; all clinic customization lives in `src/modules/site-config`, branch intake JSON schemas, and seed files.
- **No Phase 2 scope creep:** Do NOT implement `/admin`, auth/2FA, automated email/SMS senders, Telegram integrations, or analytics dashboards; keep Phase 2 hooks strictly additive per `ARCHITECTURE.md §8`.
- **Swiss Clinical White enforcement:** Zero raw hex colors in components; zero violet/purple, neon/glow, dark-mode SaaS heroes, dramatic gradients, glassmorphism bubbles, hexagonal backgrounds, or raw pink buttons; all physician portraits use `object-cover object-top`.
- **Legacy copy corrections:** `ƏTARFLI` → `Ətraflı`, `Lazer dermatalogiyası` → `Lazer dermatologiyası`, `Kosmetalogiya` → `Kosmetologiya`; zero duplicated text blocks.
- **Zero patient exposure to AI output:** No public page or API response may ever return `ai_assessments` rows or clinical brief fields.
- **Mandatory PII stripping:** No AI provider adapter may accept or transmit patient name, phone, email, IP, or un-scrubbed identifiers.
- **Safe production defaults:** `enableBeforeAfter: false`, `enableOnlineConsultation: false`, `defaultRetentionDays: 180`, `doctorWorkingLocale: 'az'`, `AI_PROVIDER=gemini` (auto-fallback to `disabled` when API key absent).
- **Mandatory medical disclaimers:** Every specialty page, patient guide article, and Before/After gallery renders the plain-language medical disclaimer; every AI clinical brief enforces the non-diagnostic notice in `az`.
- **Production CSP zero-violation gate (`T-01` & `T-12`):** Strict `Content-Security-Policy` (nonce-based via `src/proxy.ts`, no `'unsafe-eval'` in production, `upgrade-insecure-requests` gated on HTTPS `APP_URL`) must run cleanly under `npm run build && npm run start` (Next.js 16 hydration + Cloudflare Turnstile) with zero browser console CSP errors.
- **Zero reference-code enumeration (`T-07`):** On standalone `/intake`, optional `referenceCodeProvided` is never validated against existing bookings and never returns "reference code not found" errors; it is sanitized and stored strictly as optional linking metadata.
- **Zero amateur SVG slop (`T-09`):** Never use cartoon or generic SVG illustrations for the physician portrait, clinic interior, or clinical devices; use stable local media paths (`public/media/pilot/...`) with high-craft photography or clean Swiss-editorial placeholder frames so final clinic photography can be dropped in with zero code changes.

---

## Review Focus (High-Risk Failure Modes Pinned to Tests)

1. **Free-text PII leak into AI provider:** Patient enters phone (`+994 77 712 22 71`), email, or name inside free-text symptom notes → `stripPiiForClinicalAnalysis` scrubs it AND the pre-egress runtime guard aborts if any patient identifier survives (**pinned in T-07**).
2. **Single-use Step 2 intake token replay or forgery:** Reusing an already consumed `intakeLinkToken`, using an expired token, or sending a forged token → atomic DB rejection without leaking record existence (**pinned in T-07**).
3. **Plug-and-Play surface rhythm breakage:** Disabling `enableBeforeAfter`, `enableDevices`, or emptying reviews must never leave blank headings, doubled padding, or two adjacent `#F7F9FA` bands (**pinned in T-09 & T-12**).
4. **AI provider outage, timeout, or malformed model output:** Provider returns 429, hangs > 12s, or omits `mandatoryDisclaimer` → `POST /api/intake` still returns `201` in `< 300ms`; `ai_assessments` safely transitions to `failed` with sanitized `error_code` or overwrites `mandatoryDisclaimer` on success (**pinned in T-07**).
5. **Multilingual glyph fallback & mobile sticky bar collision:** `Ə/ə` and Cyrillic must load in `Source Serif 4` and `IBM Plex Sans`, zero horizontal overflow at `320px`, and the Mobile Sticky Action Bar must never obscure form submit buttons, Turnstile, or footer links (**pinned in T-09 & T-12**).

---

## Ordered Phase 1 Tickets

### T-01: Project Bootstrap, Tailwind v4 Tokens, Security Headers & Local Docker PostgreSQL

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `.env.example`
- Create: `docker-compose.yml`, `Dockerfile`
- Create: `vitest.config.ts`, `playwright.config.ts`
- Create: `src/lib/env.ts`, `src/lib/security/headers.ts`
- Create: `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/` (base shadcn primitives: `button`, `card`, `input`, `label`, `select`, `accordion`, `dialog`, `badge`, `separator`, `checkbox`, `textarea`)
- Create: `.husky/pre-commit` (lint-staged + typecheck + unit tests)
- Test: `tests/unit/env-and-headers.test.ts`

**Interfaces:**
- Produces:
  - `getServerEnv(): ServerEnv` and `getPublicEnv(): PublicEnv` in `src/lib/env.ts`
  - `buildSecurityHeaders(isProd: boolean): SecurityHeader[]` in `src/lib/security/headers.ts`
  - Swiss Clinical CSS tokens in `src/app/globals.css` matching `DESIGN.md §9`

**Steps:**
- [ ] Initialize Next.js 16 + React 19 + TypeScript strict (`noUncheckedIndexedAccess: true`) + Tailwind v4 + shadcn/ui + Vitest + Playwright via `npm`.
- [ ] Configure `next.config.ts` with `output: "standalone"`, `createNextIntlPlugin`, and strict CSP/HSTS/X-Frame-Options/Referrer-Policy/Permissions-Policy headers from `src/lib/security/headers.ts`.
- [ ] Add `docker-compose.yml` (PostgreSQL 16 with healthcheck + optional `ollama` profile) and multi-stage standalone `Dockerfile`.
- [ ] Write failing unit test `tests/unit/env-and-headers.test.ts` verifying fail-loud env parsing (invalid base64 32-byte key rejected) and presence of strict CSP (`frame-ancestors 'none'`, no `'unsafe-eval'` in prod) + HSTS headers.
- [ ] Implement `src/lib/env.ts`, `src/lib/security/headers.ts`, and `src/app/globals.css` tokens verbatim from `DESIGN.md`.
- [ ] Set up Husky + lint-staged pre-commit hook (`prettier --check`, `eslint`, `tsc --noEmit`).
- [ ] Verify: `npm run typecheck && npm run test:unit && docker compose up -d postgres`.
- [ ] Commit: `chore(bootstrap): initialize Next.js 16, Tailwind v4 tokens, Docker PG, and security headers`.

---

### T-02: Application-Layer Crypto (`AES-256-GCM`) & Security Helpers

**Files:**
- Create: `src/lib/crypto/aes-gcm.ts`
- Create: `src/lib/crypto/blind-index.ts`
- Create: `src/lib/security/turnstile.ts`
- Create: `src/lib/security/origin-check.ts`
- Test: `tests/unit/crypto-and-security.test.ts`

**Interfaces:**
- Consumes: `getServerEnv()` from `T-01`
- Produces:
  - `encryptField(plaintext: string, aad: string, keyRing?: EncryptionKeyRing): string` (`v1:<kid>:<iv>:<tag>:<ct>`)
  - `decryptField(envelope: string, aad: string, keyRing?: EncryptionKeyRing): string`
  - `normalizeAzPhone(raw: string): string` (`077 712 22 71` → `+994777122271`)
  - `computePhoneHmac(rawPhone: string, secret?: string): string`
  - `computeIpHmac(ip: string, secret?: string): string`
  - `hashTokenSha256(token: string): string`
  - `verifyTurnstileToken(token: string, remoteIp?: string, fetcher?: typeof fetch): Promise<{ ok: boolean; errorCodes?: string[] }>`
  - `verifyRequestOrigin(request: Request, allowedHosts: string[]): boolean`

**Steps:**
- [ ] Write failing tests in `tests/unit/crypto-and-security.test.ts`:
  - Encrypt/decrypt roundtrip produces unique random IVs per call.
  - Decrypt fails when `aad` mismatches (row/column swap protection) or auth tag is tampered.
  - Decrypt succeeds with rotated previous key from `CLINIC_ENCRYPTION_PREVIOUS_KEYS`.
  - `normalizeAzPhone` maps `(077) 712 22 71`, `0777122271`, and `+994 77 712 22 71` to the identical HMAC digest.
  - `verifyTurnstileToken` rejects missing tokens and respects explicit dev bypass only when `NODE_ENV !== 'production'`.
  - `verifyRequestOrigin` rejects cross-origin `POST` requests.
- [ ] Implement `src/lib/crypto/*` and `src/lib/security/*` using Node built-in `node:crypto` only.
- [ ] Verify: `npm run test:unit -- tests/unit/crypto-and-security.test.ts` passes.
- [ ] Commit: `feat(security): add AES-256-GCM field encryption, HMAC blind index, Turnstile, and origin checks`.

---

### T-03: Drizzle PostgreSQL Schema, Migrations, PG Rate Limiter, Health Route & Pilot Seed

**Files:**
- Create: `drizzle.config.ts`
- Create: `src/lib/db/types.ts`
- Create: `src/lib/db/schema.ts`
- Create: `src/lib/db/client.ts`
- Create: `src/lib/db/seed.ts`
- Create: `src/lib/security/rate-limit.ts`
- Create: `src/app/api/health/route.ts`
- Generate: `drizzle/` initial SQL migration
- Test: `tests/integration/db-schema-and-ratelimit.test.ts`

**Interfaces:**
- Consumes: `getServerEnv()`, `computeIpHmac()`
- Produces:
  - All 16 Drizzle tables & 10 enums matching `docs/DATABASE_SCHEMA.md`
  - `getDb(): DrizzleDb` and `closeDb(): Promise<void>` in `src/lib/db/client.ts`
  - `checkRateLimit(opts: { endpoint: string; ipHmac: string; limit: number; windowSeconds: number }, db?: DrizzleDb): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }>`
  - `seedPilotClinic(db?: DrizzleDb): Promise<void>` (idempotent via `onConflictDoUpdate`)

**Steps:**
- [ ] Implement `src/lib/db/types.ts` (`LocalizedTextSchema`, `LocalizedStringArraySchema`, `FaqItemSchema`) and `src/lib/db/schema.ts` (all 16 tables + CHECK constraints `before_after_consent_required_chk` and `rating BETWEEN 1 AND 5`).
- [ ] Generate and apply initial SQL migration against local Docker PostgreSQL (`npx drizzle-kit generate && npx drizzle-kit migrate`).
- [ ] Write failing integration tests in `tests/integration/db-schema-and-ratelimit.test.ts`:
  - Attempting to insert `before_after_cases` with `is_published = true` and `patient_consent_documented = false` fails at PostgreSQL CHECK constraint.
  - `checkRateLimit` atomically allows `limit` requests and blocks the `(limit + 1)`-th request with positive `retryAfterSeconds`.
  - `seedPilotClinic` is idempotent (running twice keeps exact counts: 6 specialties with corrected names `Lazer dermatologiyası`, `Kosmetologiya`, 5 physical locations + 1 online location, dated regional visits, conditions/procedures, devices, credentials, milestones, reviews, demo consented before/after cases, articles, media appearances, FAQs) and never touches patient tables.
- [ ] Implement `src/lib/security/rate-limit.ts`, `src/lib/db/seed.ts`, and `src/app/api/health/route.ts` (`SELECT 1`).
- [ ] Verify: `npm run db:migrate && npm run db:seed && npm run test:integration -- tests/integration/db-schema-and-ratelimit.test.ts`.
- [ ] Commit: `feat(db): add PostgreSQL Drizzle schema, PG rate limiter, health endpoint, and pilot seed`.

---

### T-04: `site-config` Deep Module, `next-intl` Setup & Next.js 16 `src/proxy.ts`

**Files:**
- Create: `src/modules/site-config/schema.ts`
- Create: `src/modules/site-config/clinic.config.ts`
- Create: `src/modules/site-config/index.ts`
- Create: `src/lib/i18n/localize.ts`
- Create: `src/i18n/routing.ts`, `src/i18n/request.ts`, `src/i18n/navigation.ts`
- Create: `src/proxy.ts`
- Create: `messages/az.json`, `messages/ru.json`, `messages/en.json`
- Test: `tests/unit/site-config-and-i18n.test.ts`

**Interfaces:**
- Produces:
  - `getSiteConfig(): SiteConfig`, `isSectionEnabled(flag: FeatureFlagKey, itemCount: number): boolean`, `getRetentionDeadline(from?: Date): Date`
  - `resolveLocalized(field: LocalizedText | null | undefined, locale: Locale, fallback?: Locale): string`
  - `resolveLocalizedArray(field: LocalizedStringArray | null | undefined, locale: Locale, fallback?: Locale): string[]`
  - `routing` (`locales: ['az', 'ru', 'en']`, `defaultLocale: 'az'`, `localePrefix: 'as-needed'`)

**Steps:**
- [ ] Write failing unit tests verifying:
  - Pilot `site-config` parses cleanly with `enableBeforeAfter: false`, `enableOnlineConsultation: false`, `retention.defaultDays: 180`, `doctorWorkingLocale: 'az'`, Baku hospital details.
  - `isSectionEnabled` returns `false` when flag is `false` OR `itemCount === 0`.
  - `resolveLocalized` falls back cleanly to `az` when `ru`/`en` is missing or whitespace.
  - `messages/az.json`, `messages/ru.json`, and `messages/en.json` have identical key structures and `az.json` contains zero legacy typos (`ƏTARFLI`, `dermatalogiyası`, `Kosmetalogiya`).
- [ ] Implement `site-config`, `localize.ts`, `next-intl` files, `src/proxy.ts`, and complete `messages/{az,ru,en}.json`.
- [ ] Verify: `npm run test:unit -- tests/unit/site-config-and-i18n.test.ts`.
- [ ] Commit: `feat(config,i18n): add site-config deep module, next-intl proxy, and AZ/RU/EN catalogs`.

---

### T-05: `clinical-cms` Deep Module & Structured Data (`JSON-LD`, Sitemap, Robots)

**Files:**
- Create: `src/modules/clinical-cms/repository.ts`
- Create: `src/modules/clinical-cms/types.ts`
- Create: `src/modules/clinical-cms/index.ts`
- Create: `src/lib/seo/json-ld.ts`
- Create: `src/app/sitemap.ts`, `src/app/robots.ts`
- Test: `tests/integration/clinical-cms.test.ts`

**Interfaces:**
- Consumes: `getDb()`, `getSiteConfig()`, `isSectionEnabled()`, `resolveLocalized()`
- Produces:
  - `getHomeShowcaseData(locale)`, `getAboutProfileData(locale)`, `getSpecialtyBySlug(slug, locale)`, `getBeforeAfterGallery(locale)`, `getGuidesAndMedia(locale)`, `getArticleBySlug(slug, locale)`, `listActiveSpecialties(locale)`
  - `buildPhysicianClinicJsonLd(locale)`, `buildSpecialtyJsonLd(specialty, locale)`, `buildArticleJsonLd(article, locale)`

**Steps:**
- [ ] Write failing integration tests verifying:
  - `getHomeShowcaseData('az')` returns 6 published specialties, respects feature flags (`beforeAfter.enabled === false` under default config), and computes aggregate review stats accurately.
  - `getSpecialtyBySlug('lazer-dermatologiyasi', 'ru')` resolves Russian fields and falls back to `az` where optional translations are absent.
  - `getBeforeAfterGallery('az')` returns only `is_published = true AND patient_consent_documented = true` records and respects `enableBeforeAfter`.
  - JSON-LD builders produce valid `Physician`, `MedicalClinic`, `FAQPage`, and `Article` schemas with zero raw unescaped script injection (`</script>` safely escaped).
- [ ] Implement `src/modules/clinical-cms/*`, `src/lib/seo/json-ld.ts`, `sitemap.ts`, `robots.ts`.
- [ ] Verify: `npm run test:integration -- tests/integration/clinical-cms.test.ts`.
- [ ] Commit: `feat(cms): implement clinical-cms deep module and JSON-LD/sitemap builders`.

---

### T-06: `scheduling` & `notifications` Deep Modules + `POST /api/appointments`

**Files:**
- Create: `src/modules/notifications/types.ts`
- Create: `src/modules/notifications/console-adapter.ts`
- Create: `src/modules/notifications/index.ts`
- Create: `src/modules/scheduling/validation.ts`
- Create: `src/modules/scheduling/schedule-rules.ts`
- Create: `src/modules/scheduling/index.ts`
- Create: `src/app/api/appointments/route.ts`
- Test: `tests/integration/scheduling.test.ts`

**Interfaces:**
- Consumes: `getDb()`, `getSiteConfig()`, `getRetentionDeadline()`, `encryptField()`, `computePhoneHmac()`, `hashTokenSha256()`, `checkRateLimit()`, `verifyTurnstileToken()`, `verifyRequestOrigin()`
- Produces:
  - `NotificationAdapter` + `getNotificationAdapter()` (strictly zero Telegram)
  - `getSchedulingOptions(locale, now?)`, `createAppointmentRequest(input, ctx, deps?)`
  - `POST /api/appointments` returning `201 { referenceCode, intakeLinkToken, intakeLinkExpiresAt, summary }`

**Steps:**
- [ ] Write failing integration tests covering:
  - Valid Baku weekday booking (`in_clinic`) encrypts `patient_name_enc` & `patient_phone_enc` (assert ciphertext !== plaintext in DB), stores `patient_phone_hmac`, sets `status = 'pending'`, sets `retention_expires_at` ~180 days ahead, and returns `PRV-XXXXXX` + `intakeLinkToken` (hashed in DB).
  - Regional visit booking links to matching open `regional_visit_dates` row (or accepts valid weekend fallback day) and rejects mismatched weekday.
  - `consultationType: 'online'` is rejected (`400`) when `enableOnlineConsultation === false`.
  - Missing/invalid Turnstile returns `400`; rate-limit overflow returns `429` with `Retry-After`; cross-origin POST returns `403`.
  - Notification adapter receives PII-minimal event (assert neither patient name nor phone appears in notification payload).
- [ ] Implement `notifications`, `scheduling`, and `POST /api/appointments`.
- [ ] Verify: `npm run test:integration -- tests/integration/scheduling.test.ts`.
- [ ] Commit: `feat(scheduling): add appointment request module, notification seam, and POST /api/appointments`.

---

### T-07: `intake` & `ai-assist` Deep Modules + `POST /api/intake` (`after()` Async Pipeline)

**Files:**
- Create: `src/modules/intake/schemas/dermatology-v1.json`
- Create: `src/modules/intake/schema-loader.ts`
- Create: `src/modules/intake/index.ts`
- Create: `src/modules/ai-assist/types.ts`
- Create: `src/modules/ai-assist/pii-stripper.ts`
- Create: `src/modules/ai-assist/prompts.ts`
- Create: `src/modules/ai-assist/adapters/gemini.ts`
- Create: `src/modules/ai-assist/adapters/groq.ts`
- Create: `src/modules/ai-assist/adapters/ollama.ts`
- Create: `src/modules/ai-assist/adapters/disabled.ts`
- Create: `src/modules/ai-assist/index.ts`
- Create: `src/app/api/intake/route.ts`
- Test: `tests/unit/pii-stripper-and-ai.test.ts`, `tests/integration/intake-pipeline.test.ts`

**Interfaces:**
- Consumes: `getDb()`, `getSiteConfig()`, `encryptField()`, `decryptField()`, `computePhoneHmac()`, `hashTokenSha256()`, `checkRateLimit()`, `verifyTurnstileToken()`, `getNotificationAdapter()`, `after` from `next/server`
- Produces:
  - `getIntakeSchema(specialtySlug?)`, `validateIntakeLinkToken(token)`, `submitPreVisitIntake(input, ctx, deps?)`
  - `stripPiiForClinicalAnalysis(answers, knownPii?)`, `assertNoPiiInPayload(payload, knownPii)`, `resolveAiProviderAdapter()`, `processIntakeAssessmentAsync(intakeId, snapshot, knownPii?, deps?)`
  - `POST /api/intake` returning `201 { intakeId, status: 'received' }` (NEVER AI output)

**Steps:**
- [ ] Write failing unit tests (`tests/unit/pii-stripper-and-ai.test.ts`) pinning **Review Focus #1 & #4**:
  - `stripPiiForClinicalAnalysis` drops all non-allowlisted fields (`patientName`, `phone`, `email`, `dob`) and scrubs embedded phones (`+994 77 712 22 71`, `050-123-45-67`) and emails from free-text notes.
  - `assertNoPiiInPayload` throws `PII_GUARD_ABORT` if any residual patient name/phone fragment is detected.
  - `GeminiFlashAdapter`, `GroqAdapter`, `OllamaAdapter` parse strict `ClinicalBriefSchema` and unconditionally enforce `mandatoryDisclaimer` in `site-config.doctorWorkingLocale` (`az`).
  - Provider selection defaults to `gemini` and auto-degrades to `disabled` when `GEMINI_API_KEY` is empty.
  - Provider 429, 12s abort timeout, or invalid JSON transitions `ai_assessments` to `failed` with sanitized `error_code` without throwing uncaught rejections.
- [ ] Write failing integration tests (`tests/integration/intake-pipeline.test.ts`) pinning **Review Focus #2**:
  - Post-booking intake with valid `intakeLinkToken` binds `appointment_request_id` and nulls `intake_link_token_hash` atomically; replaying the same token returns `409`/`400`.
  - Standalone `/intake` submission encrypts `patient_name_enc`, `patient_phone_enc`, `answers_enc`, stores `patient_phone_hmac`, records `consent_version`, `consent_accepted_at`, `consent_ip_hmac`.
  - Missing `consentAccepted: true` or stale `consentVersion` fails with `400`.
  - Response body of `POST /api/intake` contains ZERO clinical brief / AI fields.
- [ ] Implement `intake`, `ai-assist`, and `POST /api/intake` scheduling `processIntakeAssessmentAsync` inside `after()`.
- [ ] Verify: `npm run test:unit && npm run test:integration -- tests/integration/intake-pipeline.test.ts`.
- [ ] Commit: `feat(intake,ai-assist): add optional encrypted intake, PII stripper, provider-agnostic AI adapters, and async POST /api/intake`.

---

### T-08: Phase 1 Authorized Clinician CLI Tools

**Files:**
- Create: `scripts/clinic-inspect.ts`
- Create: `scripts/clinic-retry-ai.ts`
- Create: `scripts/clinic-purge-expired.ts`
- Modify: `package.json` (`clinic:inspect`, `clinic:retry-ai`, `clinic:purge-expired` scripts)
- Test: `tests/integration/clinic-cli.test.ts`

**Interfaces:**
- Consumes: `getDb()`, `decryptField()`, `stripPiiForClinicalAnalysis()`, `processIntakeAssessmentAsync()`
- Produces: Auditable Phase 1 CLI commands for reading decrypted appointments/intakes/AI briefs, retrying failed AI jobs, and purging retention-expired records.

**Steps:**
- [ ] Write failing integration tests verifying:
  - Inspection helper decrypts `appointment_requests`, linked `intake_submissions`, and `ai_assessments` (displaying non-diagnostic disclaimer and highlighting `red_flag_count > 0`).
  - Retention purge deletes records past `retention_expires_at` in safe FK order while leaving unexpired records intact.
- [ ] Implement `scripts/clinic-inspect.ts`, `scripts/clinic-retry-ai.ts`, and `scripts/clinic-purge-expired.ts`.
- [ ] Verify: `npm run test:integration -- tests/integration/clinic-cli.test.ts`.
- [ ] Commit: `feat(cli): add authorized clinic:inspect, clinic:retry-ai, and clinic:purge-expired scripts`.

---

### T-09: Swiss Clinical Layout Shell, Pilot Visual Assets & Home Showcase (`/[locale]`)

**Files:**
- Create: `public/media/pilot/*` (clean, high-craft local clinical photography/illustrations for hero portrait, clinic exterior/interior, devices, guides, and demo before/after frames)
- Create: `src/components/layout/surface-band.tsx`, `site-header.tsx`, `site-footer.tsx`, `locale-switcher.tsx`, `mobile-sticky-bar.tsx`
- Create: `src/components/showcase/hero-section.tsx`, `specialty-grid.tsx`, `first-visit-steps.tsx`, `regional-schedule-summary.tsx`, `device-showcase.tsx`, `review-summary.tsx`, `featured-guides.tsx`, `prep-faq-section.tsx`, `medical-disclaimer.tsx`
- Create: `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/[locale]/not-found.tsx`
- Test: `tests/unit/surface-band-and-plug-and-play.test.tsx`

**Interfaces:**
- Consumes: `getSiteConfig()`, `getHomeShowcaseData(locale)`, `buildPhysicianClinicJsonLd(locale)`, `DESIGN.md` tokens
- Produces: Complete Swiss Clinical White shell (`Source Serif 4` + `IBM Plex Sans` + `IBM Plex Mono`) and Home Page with dynamic alternating `<SurfaceBand>` rhythm.

**Steps:**
- [ ] Load `Source_Serif_4`, `IBM_Plex_Sans`, and `IBM_Plex_Mono` via `next/font/google` with `['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']` in `src/app/layout.tsx`.
- [ ] Write failing component unit test pinning **Review Focus #3**: when middle Plug-and-Play sections are disabled or empty, rendered `<SurfaceBand>` list never renders empty headings and strictly alternates `canvas` / `surface-subtle`.
- [ ] Implement `SiteHeader`, `LocaleSwitcher` (`AZ | RU | EN`), `SiteFooter`, `MobileStickyBar` (`Zəng et | WhatsApp | Qəbula Yazıl`, `pb-20 md:pb-0` clearance), and all Home showcase sections adhering strictly to `DESIGN.md` (all doctor portraits `object-cover object-top`, zero raw hex colors, zero forbidden AI-slop effects).
- [ ] Verify: `npm run typecheck && npm run test:unit && npm run build`.
- [ ] Commit: `feat(ui): build Swiss Clinical White shell, mobile sticky bar, and Home showcase`.

---

### T-10: Public Clinical Pages (About, 6 Specialties, Ethical Before/After, Guides & Media, Contact, Privacy)

**Files:**
- Create: `src/components/showcase/credential-lightbox.tsx`, `condition-guide-search.tsx`, `before-after-card.tsx` (mandatory blur + "Şəkli göstər" Reveal Gate), `media-appearances-grid.tsx`
- Create: `src/app/[locale]/about/page.tsx`
- Create: `src/app/[locale]/specialties/page.tsx`, `src/app/[locale]/specialties/[slug]/page.tsx`
- Create: `src/app/[locale]/cases/page.tsx`
- Create: `src/app/[locale]/guides/page.tsx`, `src/app/[locale]/guides/[slug]/page.tsx`
- Create: `src/app/[locale]/contact/page.tsx`
- Create: `src/app/[locale]/privacy/page.tsx`
- Test: `tests/unit/before-after-reveal-gate.test.tsx`

**Interfaces:**
- Consumes: `clinical-cms` functions, `getSchedulingOptions(locale)`, `buildSpecialtyJsonLd`, `buildArticleJsonLd`, `MedicalDisclaimer`
- Produces: Complete public clinical site across all 3 locales with per-specialty JSON-LD, intake shortcuts (`/intake?specialty=<slug>`), lightbox credentials, searchable conditions/procedures, ethical Before/After Reveal Gate, and Baku + Regional calendar view.

**Steps:**
- [ ] Write failing unit test for `BeforeAfterCard`: renders images blurred by default with visible Reveal Gate confirmation button; clicking toggles unblurred view and shows Hide button; never renders unconsented cases.
- [ ] Implement About (year timeline, lightbox gallery, intro video slot, searchable/categorized condition & procedure directory), Specialties index + 6 detail pages (with FAQs, JSON-LD, intake shortcut, Medical Disclaimer), flag-gated `/cases`, `/guides` + `/guides/[slug]` + TV/YouTube Media Appearances, `/contact` (Baku Mon–Fri 09:00–16:00 + Saturday Lənkəran-Şəki + Sunday Gəncə-Salyan dated schedule + map), and `/privacy`.
- [ ] Verify: `npm run typecheck && npm run test:unit && npm run build`.
- [ ] Commit: `feat(pages): implement About, Specialties, Ethical Cases, Guides/Media, Contact, and Privacy pages`.

---

### T-11: Frictionless 20-Second Booking (`/book`), Optional Step 2 Intake & Standalone `/intake`

**Files:**
- Create: `src/components/forms/turnstile-field.tsx`
- Create: `src/components/forms/quick-booking-form.tsx`
- Create: `src/components/forms/post-booking-confirmation.tsx`
- Create: `src/components/forms/multi-step-intake-form.tsx`
- Create: `src/app/[locale]/book/page.tsx`
- Create: `src/app/[locale]/intake/page.tsx`
- Test: `tests/unit/booking-and-intake-forms.test.tsx`

**Interfaces:**
- Consumes: `getSchedulingOptions(locale)`, `getIntakeSchema(specialtySlug)`, `validateIntakeLinkToken(token)`, `POST /api/appointments`, `POST /api/intake`
- Produces: Zero-friction 20-second booking form, post-booking confirmation with optional Step 2 intake invitation (clear opt-out), and standalone `/intake` questionnaire.

**Steps:**
- [ ] Write failing component tests verifying:
  - Step 1 booking form submits only name, phone, consultation type, location, preferred date, and time window (zero mandatory medical questionnaire).
  - Confirmation screen shows `PRV-XXXXXX` reference code and presents the 2-minute intake as strictly optional with a clear exit/home link.
  - Multi-step intake blocks final submit until explicit versioned consent checkbox is checked, shows field-level errors directly under fields, and never displays AI clinical output upon completion.
- [ ] Implement booking and multi-step intake UI components + `/book` and `/intake` pages (supporting `?specialty=<slug>` pre-selection from Specialty pages).
- [ ] Verify: `npm run typecheck && npm run test:unit && npm run build`.
- [ ] Commit: `feat(forms): implement 20-second booking flow, optional post-booking intake, and standalone /intake`.

---

### T-12: Real-Browser Playwright E2E, Visual Swiss Clinical Audit & Final Security Verification

**Files:**
- Create: `tests/e2e/public-showcase.spec.ts`
- Create: `tests/e2e/booking-and-intake.spec.ts`
- Create: `tests/e2e/visual-and-a11y.spec.ts`
- Create: `docs/VERIFICATION_REPORT.md` (final evidence report upon completion)

**Interfaces:**
- Verifies all Phase 1 specifications end-to-end against live Next.js production build + Docker PostgreSQL.

**Steps:**
- [ ] Write Playwright E2E specs pinning **Review Focus #3 & #5**:
  - Load Home, About, Specialty detail (`lazer-dermatologiyasi`), Guides, Contact, Book, and Intake across `az`, `ru`, `en` at `1440×900`, `1024×768`, `768×1024`, `390×844`, and `320×568`.
  - Assert zero console/page errors, zero horizontal overflow (`scrollWidth <= innerWidth`), loaded `Source Serif 4` and `IBM Plex Sans` fonts, `Ə/ə` and Cyrillic text presence, `object-top` on doctor portraits, and Mobile Sticky Bar non-overlap with bottom controls/footer.
  - Assert zero legacy typos (`ƏTARFLI`, `dermatalogiyası`, `Kosmetalogiya`) across rendered DOM.
  - Execute full Step 1 booking → confirmation (`PRV-XXXXXX`) → optional Step 2 intake submission → verify DB ciphertext + `ai_assessments` record + `clinic:inspect` decryption output, AND assert zero AI text appears anywhere in browser DOM or network responses.
  - Execute standalone `/intake` submission with versioned consent.
  - Toggle `enableBeforeAfter=true` in test env and verify blur default → Reveal Gate click → unblurred display.
- [ ] Capture and visually inspect real browser screenshots at `1440px` and `390px` against `DESIGN.md` anti-slop guardrails.
- [ ] Run security checklist (`security-reviewer` + `code-review` + `npm audit` + secret scan + header inspection).
- [ ] Run full verification gate: `npm run lint && npm run typecheck && npm run test:unit && npm run test:integration && npm run build && npm run test:e2e`.
- [ ] Commit: `test(e2e): add Playwright visual, responsive, accessibility, and booking/intake E2E verification`.
