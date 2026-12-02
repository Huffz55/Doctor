---
status: accepted
date: 2026-12-02
---

# 0001 — Single-Tenant Golden Blueprint Architecture

We will build this codebase as an isolated **single-tenant Golden Blueprint**—each specialist clinic gets its own cloned deployment, domain, environment secrets, and dedicated PostgreSQL database—rather than a shared multi-tenant platform.

## Considered Options

1. **Isolated Single-Tenant Golden Blueprint (Chosen):** One codebase cloned per physician; all doctor-specific identity, feature flags, retention policy, and intake schemas live in `src/modules/site-config` and seed files; zero `tenant_id` columns or cross-tenant row-level filtering.
2. **Shared Multi-Tenant SaaS:** Single deployment and shared database with `clinic_id` partitioning and subdomain/custom-domain routing.

## Consequences

- **Strong clinical data isolation:** Each physician's encrypted patient intake records and encryption keys live in an independent database and runtime, eliminating cross-clinic data-leak blast radius and simplifying local medical privacy compliance.
- **Fast repeatable onboarding:** Launching a new specialist (e.g., cardiologist or ENT) requires replacing `site-config`, intake JSON schema, clinical seed data, and `.env` without modifying core modules.
- **Upgrade discipline:** Blueprint improvements propagate to existing clinic deployments via standard git merges/releases rather than a single global deploy.
- **Phase 2 compatibility:** Even if a future clinic hosts multiple doctors under one brand ("Clinic Suite"), `practitioner_id` can be added as an optional table without introducing cross-customer multi-tenancy.
