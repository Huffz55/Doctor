---
status: accepted
date: 2026-12-02
---

# 0004 — Non-Blocking, PII-Stripped, Provider-Agnostic AI Clinical Assist

AI-assisted pre-visit summarization will run **asynchronously after response** (`next/server` `after()`) behind a provider-agnostic adapter seam (`gemini | groq | ollama | disabled`), consuming exclusively a **structurally PII-stripped clinical snapshot** and persisting encrypted clinician-only output in `site-config.doctorWorkingLocale` (`az`).

## Considered Options

1. **Async `after()` + Structural PII Stripper + Provider Adapter Seam (Chosen):** Return HTTP 201 to the patient immediately upon persisting the encrypted intake; execute the AI call asynchronously with a strict 12s timeout into a separate `ai_assessments` table (`queued -> processing -> completed | failed | skipped`).
2. **Synchronous AI call during `POST /api/intake`:** Blocks patient confirmation by 2–10 seconds and risks failing a patient's intake submission if a free-tier LLM rate limit or outage occurs.
3. **Hardcoding a single vendor SDK (e.g., Gemini only):** Locks future clinic deployments out of Groq or air-gapped local Ollama (`medgemma:4b`) deployments.

## Consequences

- **Zero patient-facing risk:** AI latency, quota exhaustion, malformed model JSON, or provider downtime never degrades or fails patient intake submission, and AI output is architecturally impossible to render on any public route.
- **Structural PII guarantee:** `stripPiiForClinicalAnalysis()` builds a fresh allowlisted DTO containing only clinical fields (age band, duration, symptom category, allergies, medications, structured clinical answers) and scrubs accidental phone/email patterns from free-text symptom notes. Identity fields (`patientName`, `phone`, `email`, `ip`) are never part of the type signature accepted by any AI provider adapter.
- **Doctor-language consistency:** Even when a patient fills the intake in Russian or English, the system instructs the provider to return the Zod-validated JSON clinical brief in `site-config.doctorWorkingLocale` (`az`) with the mandatory non-diagnostic disclaimer attached.
- **Safe default degradation:** Defaults to `AI_PROVIDER=gemini` when `GEMINI_API_KEY` is present and automatically degrades to `disabled` (recording status `skipped`) when no key/endpoint is configured.
