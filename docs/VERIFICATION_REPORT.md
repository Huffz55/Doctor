# Phase 1 Verification Report — Specialist Clinic Golden Blueprint

**Pilot Deployment:** Dr. Pərviz Dadaşov (`dermatoloqparviz.az` — Məlhəm Beynəlxalq Hospital, Baku)
**Date:** 2026-12-02
**Scope:** Phase 1 (`T-01` through `T-12`) — Single-tenant Swiss Clinical White showcase, frictionless 20-second appointment request (`/book`), strictly optional encrypted pre-visit intake (`/intake`), clinician-only provider-agnostic AI decision support (`after()`), and authorized Phase 1 clinician CLI tools. Phase 2 (`/admin`, 2FA, automated SMS/Email, Clinic Suite) intentionally excluded.

---

## 1. Automated Verification Gate

| Check                                 | Command                                                                                                                                                                          | Observed Result                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| TypeScript strict check               | `npm run typecheck`                                                                                                                                                              | Pass (`tsc --noEmit`, exit 0)                                                                               |
| ESLint                                | `npm run lint`                                                                                                                                                                   | Pass (`eslint --cache .`, exit 0)                                                                           |
| Unit tests                            | `npm run test:unit`                                                                                                                                                              | Pass — **7 files, 42/42 tests passed**                                                                      |
| Integration tests (Batch 1–2)         | `npm run test:integration`                                                                                                                                                       | Pass — **24/24 tests passed** (crypto, PG schema/rate-limit, scheduling, intake/AI pipeline, clinician CLI) |
| Production build                      | `npm run build`                                                                                                                                                                  | Pass — Next.js 16.4.6 Turbopack build, all 18 routes compiled cleanly                                       |
| Production E2E (default flags)        | `PLAYWRIGHT_PORT=3000 PLAYWRIGHT_BEFORE_AFTER_ENABLED=false npx playwright test`                                                                                                 | Pass — **8/8 tests passed** against `next start` + Docker PostgreSQL                                        |
| Production E2E (Before/After enabled) | `PLAYWRIGHT_PORT=3001 ENABLE_BEFORE_AFTER=true PLAYWRIGHT_BEFORE_AFTER_ENABLED=true npx playwright test tests/e2e/public-showcase.spec.ts -g "Ethical Before/After Reveal Gate"` | Pass — **1/1 test passed** (`blur(18px)` → `none` → `blur(18px)`)                                           |
| Production dependency audit           | `npm audit --omit=dev`                                                                                                                                                           | Pass — **0 vulnerabilities**                                                                                |
| Static hygiene scans                  | Raw hex (`src/components`, `src/app`), Telegram (`src`, `scripts`), legacy typos & AI-slop classes                                                                               | Pass — **0 raw hex**, **0 Telegram references**, **0 legacy typos/slop classes**                            |

---

## 2. Pinned Guardrails Verification

1. **Strict Production CSP (`T-01` & `T-12`):**
   - Verified in live Chromium against `npm run build && npx next start` on `http://localhost:3000` with DOM `securitypolicyviolation`, `console`, `pageerror`, and network `>=400` telemetry.
   - Decoupled client locale constants into `src/lib/i18n/locales.ts` so Zod v4 stays strictly server-side, eliminating its client `Function("")` JIT probe without weakening CSP (`script-src 'self' 'nonce-...' https://challenges.cloudflare.com`, zero `'unsafe-eval'`, zero `'unsafe-inline'` in `script-src`).
   - Verified **0 CSP violations**, **0 console errors**, and **0 page errors** across Home (`az`/`ru`/`en`), About, Specialties, Guides, Contact, Privacy, 404 routes, `/cases`, `/book`, and `/intake` (including live Cloudflare Turnstile test widget hydration and token submission).
2. **Zero Reference-Code Enumeration (`T-07` & `T-12`):**
   - Verified in both integration tests and Playwright E2E: standalone `/intake` accepts a non-existent `referenceCodeProvided` (`PRV-999999`) with HTTP `201` and never queries `appointment_requests` or leaks code existence.
3. **Zero Amateur SVG Slop & Visual Craft (`T-09` & `T-12`):**
   - All primary clinical photography (`doctor-portrait.jpg`, `device-dermoscopy.jpg`, `device-laser-co2.jpg`, `device-vascular.jpg`) staged under `public/media/pilot/` and served cleanly with `object-cover object-top` on physician portraits.

---

## 3. Real-Browser Visual, Responsive & Accessibility Audit

- **Responsive Matrix (`tests/e2e/visual-and-a11y.spec.ts`):** Verified zero horizontal overflow (`scrollWidth <= innerWidth + 1`) across `1440×900`, `1024×768`, `768×1024`, `390×844`, and `320×568` on `/`, `/about`, `/specialties/lazer-dermatologiyasi`, `/contact`, `/book`, and `/intake`.
- **Typography & Localization:** Confirmed `Source Serif 4` and `IBM Plex Sans` loaded via `document.fonts`, crisp Azerbaijani `Ə/ə` and Russian Cyrillic glyphs, `localeDetection: false` so `/` always opens in Azerbaijani (`az`), and zero legacy typos (`ƏTARFLI`, `dermatalogiyası`, `Kosmetalogiya`, `Tıbbi`, `Görseli`, `İsteğe`).
- **Mobile Sticky Bar & Keyboard Navigation:** Verified `MobileStickyBar` (`Zəng et | WhatsApp | Qəbula Yazıl`) is visible below `768px`, hidden on desktop, does not overlap footer links/copyright at max scroll, and keyboard Tab focuses `#main-content` skip link.
- **Screenshot Audit Fixes Caught & Re-Verified (`playwright-audit/`):**
  - Updated `clinical-hero-enter` in `src/app/globals.css` from `opacity: 0` to `opacity: 0.94` (`translateY(6px)`) so the above-the-fold hero paints immediately without a blank initial frame.
  - Replaced Tailwind v3 `blur-0` with Tailwind v4 `blur-none` in `src/components/showcase/before-after-card.tsx` and verified computed CSS `filter` transitions cleanly from `blur(18px)` to `none` on clicking `Şəkli göstər`.
  - Removed duplicate heading on `/specialties` (`showHeading={false}` on `SpecialtyGrid`).
- **End-to-End Encrypted Roundtrip (`tests/e2e/booking-and-intake.spec.ts`):**
  - Verified 20-second booking → `PRV-XXXXXX` confirmation → optional Step 2 intake → `201 { intakeId, status: 'received' }` with zero AI fields in HTTP response or DOM → AES-256-GCM ciphertext (`v1:...`) and burned single-use `intake_link_token_hash` (`NULL`) in PostgreSQL → decrypted output via `scripts/clinic-inspect.ts --ref <PRV-XXXXXX>`.

---

## 4. Security & Code Review Summary

### Security Audit

- **Critical / High:** None found.
- **Verified Controls:** Zero hardcoded secrets; AES-256-GCM with 12-byte CSPRNG IVs, 16-byte auth tags, row-bound `table:recordId:column` AAD, and versioned key rotation; domain-separated HMAC-SHA256 blind indexes; atomic single-use `intakeLinkToken` consumption; zero reference-code enumeration; versioned explicit consent (`2026-12-v1`); zero AI exposure to patients; nonce-based CSP + API `default-src 'none'` / `no-store`; XSS-safe JSON-LD & zero-`dangerouslySetInnerHTML` Markdown; 100% parameterized Drizzle queries; zero Telegram integration.
- **Follow-up Hardening Backlog (Non-Blocking for Phase 1 Pilot):**
  - _Medium:_ Strip/trust proxy IP headers only behind configured edge proxy (`src/lib/security/origin-check.ts`); tighten pre-egress PII guard on `specialtySlug`/`chiefComplaintCategory` and 7-digit phone/national-ID patterns (`src/modules/ai-assist/pii-stripper.ts`) and fail closed if linked-appointment decryption fails (`src/modules/intake/index.ts`).
  - _Low:_ Reject Cloudflare test Turnstile secret (`1x0000...AA`) when `NODE_ENV=production` on live deployment (`src/lib/env.ts`); add `path.resolve` root containment in `src/lib/media/resolve-asset.ts`.

### Standards Review

- **Verified Clean:** Zero raw hex colors in `src/components/` or `src/app/`; zero violet/purple/indigo, gradients, eyebrow kickers, `border-l-* > 1px`, or amateur SVGs; zero legacy typos; code and comments in English; 176/176 `az`/`ru`/`en` message-key parity.
- **Follow-up Refactoring Backlog (Post-Pilot Blueprint Polish):**
  - Re-export `IntakeSchemaDefinition` from `@/modules/intake` instead of importing internal `schema-loader` in form components; generalize hardcoded dermatology form fields and pilot fallback strings (`'dermatologiya'`) for future non-dermatology clones.
  - Add `aria-describedby` linking invalid inputs to error alerts, raise secondary Reveal Gate / `LocaleSwitcher` buttons to `>=44px`, add prefilled WhatsApp text in `MobileStickyBar`, and gate regional schedule cards on `upcomingRegionalVisits.length > 0`.
  - Add `hreflang` alternates to `guides/[slug]/page.tsx` and `MedicalWebPage` JSON-LD on articles; align `messages/en.json:164` ("visit slot") and Cyrillic typo in `src/lib/db/seed.ts:1019` (`получилa`).
