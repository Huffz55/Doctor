---
status: accepted
date: 2026-12-02
---

# 0007 — Plug-and-Play Section Gating and Ethical Before/After Reveal Gate

All optional showcase sections (devices, Before/After gallery, verified reviews, certificates/congresses, online consultation, regional schedule) will be gated through a single deterministic visibility rule (`featureFlag === true && dataset.length > 0`), and all Before/After clinical photography must render behind a **default blur + explicit confirmation Reveal Gate** with `enableBeforeAfter: false` as the safe production default.

## Considered Options

1. **Joint flag + data-presence gating + mandatory Reveal Gate (Chosen):** Sections either render complete, design-system-compliant bands or return `null` cleanly with zero empty headings, orphan wrappers, or vertical whitespace drift. Demo seed data is still seeded for every plug-and-play module so developers can toggle flags and verify visual output in Playwright.
2. **Static page layout with hardcoded placeholders when empty:** Produces embarrassing "Coming soon" boxes or broken spacing when a newly cloned doctor lacks certificates, devices, or consented before/after imagery.

## Consequences

- **Zero-refactor onboarding for any specialty:** A newly onboarded physician without laser devices or before/after photos ships a complete, balanced Swiss Clinical site immediately; enabling a module later requires only adding records and flipping one boolean in `site-config`.
- **Medical ethics & patient dignity by default:** Dermatology images can be visually sensitive. Enforcing `blur-lg` + explicit "Show image" toggle per case (plus requiring `patient_consent_documented = true` in the DB schema) protects visitors in public spaces and enforces clinical compliance.
- **Deterministic section rhythm:** Alternating surface bands (`canvas #FFFFFF` vs `surface-subtle #F7F9FA`) are computed dynamically from the array of *active* rendered sections rather than hardcoded per component, preventing adjacent same-color bands when a middle section is disabled.
