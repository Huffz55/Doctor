---
status: accepted
date: 2026-12-02
---

# 0005 — JSONB Localized Columns for Clinical Records with `next-intl` UI Catalogs

Clinical content stored in PostgreSQL (specialties, conditions, devices, certificates, reviews, before/after cases, articles, media appearances, locations, FAQs) will store translations in **Zod-validated `JSONB { az, ru, en }` columns** with automatic fallback to `az`, while static interface chrome lives in `next-intl` message files (`messages/{az,ru,en}.json`).

## Considered Options

1. **JSONB `{ az, ru, en }` + `next-intl` UI catalogs (Chosen):** Single row per clinical entity; `resolveLocalized(field, locale, 'az')` resolves requested locale with deterministic fallback to the default locale (`az`).
2. **Separate `*_translations` join tables per entity:** Doubles table count (~24 tables instead of ~12), complicates Drizzle queries and seeding, and slows down cloning the Golden Blueprint for new doctors.
3. **Hardcoded MDX/TS files instead of PostgreSQL:** Blocks Phase 2 `/admin` CMS editing without a full storage migration.

## Consequences

- **Zero-join reads & clean seeding:** Each clinical table stays compact, strongly typed via Drizzle `.$type<LocalizedText>()` and runtime-validated via Zod, making single-doctor seeding and future cloning straightforward.
- **Graceful partial translation:** Launches in `az` while allowing incremental `ru` and `en` clinical article translation without broken empty cards—missing or blank `ru`/`en` fields seamlessly render `az`.
- **Searchability:** Search across clinical conditions and procedures queries JSONB text fields (`->> 'az'`, `->> 'ru'`, `->> 'en'`) with functional/trigram indexing as catalogs grow.
- **Phase 2 `/admin` readiness:** Updating all three locales of a specialty or article becomes a single atomic row update.
