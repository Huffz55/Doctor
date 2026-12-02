---
status: accepted
date: 2026-12-02
---

# 0002 — Request-Based Scheduling with Dated Regional Visits

Phase 1 appointment intake uses a **request-based (`pending`) booking model** with preferred date and coarse time window rather than live slot locking, paired with a **dated regional visit calendar** that falls back to recurring weekend city rules.

## Considered Options

1. **Request-based scheduling + dated regional visits (Chosen):** Patients submit an Appointment Request in ~20 seconds (`in_clinic`, `regional`, or feature-flagged `online`), picking either a Baku weekday date/window or an upcoming regional visit date (Lənkəran, Şəki, Gəncə, Salyan). Clinic staff confirm manually.
2. **Real-time hard slot locking:** Prevent double-booking in PostgreSQL immediately in Phase 1.

## Consequences

- **Zero double-booking illusion:** Because Phase 1 has no `/admin` panel and patients continue booking via phone and WhatsApp in parallel, hard slot locking would falsely advertise occupied slots as free. Request-based flow sets honest expectations.
- **Accurate multi-city weekend scheduling:** The pilot physician rotates between Lənkəran and Şəki on Saturdays and between Gəncə and Salyan on Sundays. Explicit `regional_visit_dates` rows let the clinic publish exact dates per city while falling back gracefully to weekday/weekend recurring rules when specific dates are not yet posted.
- **Zero-refactor Phase 2 migration:** `appointment_requests` includes nullable `slot_id` and `confirmed_start_at` / `confirmed_end_at` columns from Day 1, allowing Phase 2 `/admin` to enable strict slot reservation by adding an `appointment_slots` table and enforcing a unique partial index.
