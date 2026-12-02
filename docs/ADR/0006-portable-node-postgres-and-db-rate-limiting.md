---
status: accepted
date: 2026-12-02
---

# 0006 — Portable Standalone Node.js + `node-postgres` + PostgreSQL-Backed Rate Limiting

The runtime will target **Next.js 16 `output: "standalone"`** with standard **`node-postgres` (`pg.Pool`)**, local **Docker Compose** PostgreSQL, and **PostgreSQL-backed rate limiting**, using `npm` as the package manager.

## Considered Options

1. **Standalone Node.js + `pg` + PostgreSQL rate limiting (Chosen):** Zero vendor-specific database driver or Redis requirement; runs identically on self-hosted VPS/Docker/Coolify (enabling local Ollama) and on managed Postgres hosts (Neon/Supabase) or Vercel via a standard `DATABASE_URL`.
2. **Neon/Vercel-specific serverless driver + Upstash Redis:** Adds external SaaS dependencies per cloned doctor and prevents local Ollama access in production.
3. **In-memory Node.js Map rate limiter:** Resets on container restart and fails under multi-instance or serverless deployments.

## Consequences

- **One-service infrastructure per doctor:** Each clinic deployment needs only the Next.js container and a single PostgreSQL instance—dramatically lowering per-doctor hosting overhead and operational complexity.
- **Persistent, atomic rate limiting:** Public endpoints (`POST /api/appointments`, `POST /api/intake`) share a single `rate_limit_buckets` table updated via atomic PostgreSQL `INSERT ... ON CONFLICT DO UPDATE`, guaranteeing consistent enforcement across restarts and serverless invocations.
- **Local Ollama support:** Self-hosted VPS/Docker deployments can connect directly to a private `ollama` container (`medgemma:4b`) over the internal Docker network with zero external API traffic.
