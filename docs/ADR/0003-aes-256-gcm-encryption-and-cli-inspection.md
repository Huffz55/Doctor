---
status: accepted
date: 2026-12-02
---

# 0003 — AES-256-GCM Application-Layer Encryption, Retention Policy, and Phase 1 CLI Inspection

All sensitive patient pre-visit intake payloads, patient contact details stored with intake records, and clinician-only AI clinical briefs will be encrypted at the application layer with **AES-256-GCM** using versioned keys and record-bound AAD, governed by a configurable **180-day default retention horizon**, and inspected in Phase 1 via an authorized server/local CLI (`npm run clinic:inspect`).

## Considered Options

1. **Application-layer AES-256-GCM + CLI inspection + Notification stub (Chosen):** Encrypt before database writes with `v1:<kid>:<iv>:<tag>:<ciphertext>` envelopes and AAD (`table:recordId:column`). Provide `npm run clinic:inspect` for Phase 1 clinician review and keep `src/modules/notifications` as a clean interface + dev console logger (zero Telegram).
2. **Plaintext PostgreSQL columns relying solely on disk encryption:** Faster to inspect in a generic SQL client, but exposes sensitive medical history in backups, read replicas, and DB viewer sessions.
3. **Lightweight token-gated web viewer in Phase 1:** Introduces premature authentication surface before Phase 2's full `/admin` + 2FA implementation.

## Consequences

- **Defense in depth:** A raw database dump or SQL read compromise cannot reveal pre-visit medical histories or AI clinical briefs without `CLINIC_ENCRYPTION_KEY`.
- **Key rotation readiness:** Embedding `<kid>` (key identifier) inside every ciphertext envelope enables seamless key rotation without downtime.
- **Blind-index linking without exposing plaintext:** Standalone `/intake` submissions can optionally link to phone/WhatsApp visits using an HMAC-SHA256 normalized phone hash (`phone_hmac`) rather than indexing raw phone numbers.
- **Operational workflow in Phase 1:** Authorized staff inspect decrypted records and run retention purges via `npm run clinic:inspect` and `npm run clinic:purge-expired` until Phase 2 adds `/admin` + 2FA and Email/SMS notification adapters.
