import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import {
  beforeAfterCases,
  patientReviews,
  practiceLocations,
  regionalVisitDates,
  specialties,
} from '@/lib/db/schema';
import { seedPilotClinic } from '@/lib/db/seed';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { GET as getHealth } from '@/app/api/health/route';

describe('PostgreSQL schema, constraints, rate limiter, and idempotent pilot seed', () => {
  it('seeds pilot clinic idempotently with corrected Azerbaijani spelling and complete plug-and-play datasets', async () => {
    const db = getDb();

    await seedPilotClinic(db);
    const firstSpecialties = await db.select().from(specialties);
    const firstLocations = await db.select().from(practiceLocations);
    const firstRegionalDates = await db.select().from(regionalVisitDates);

    // Run seed a second time to verify strict idempotency
    await seedPilotClinic(db);
    const secondSpecialties = await db.select().from(specialties);
    const secondLocations = await db.select().from(practiceLocations);

    expect(firstSpecialties).toHaveLength(6);
    expect(secondSpecialties).toHaveLength(6);
    expect(firstLocations).toHaveLength(6);
    expect(secondLocations).toHaveLength(6);
    expect(firstRegionalDates.length).toBeGreaterThanOrEqual(8);

    const azTitles = secondSpecialties.map((s) => s.title.az);
    expect(azTitles).toContain('Dermatologiya');
    expect(azTitles).toContain('Trixologiya');
    expect(azTitles).toContain('Venerologiya');
    expect(azTitles).toContain('Dermatocərrahiyyə');
    expect(azTitles).toContain('Lazer dermatologiyası');
    expect(azTitles).toContain('Kosmetologiya');
    // Ensure legacy spelling typos are absent
    for (const title of azTitles) {
      expect(title).not.toMatch(/dermatalogiyası|Kosmetalogiya|ƏTARFLI/i);
    }
  });

  it('enforces PostgreSQL CHECK constraint forbidding published before/after cases without patient consent', async () => {
    const db = getDb();
    const [specialty] = await db.select().from(specialties).limit(1);
    expect(specialty).toBeDefined();

    await expect(
      db.insert(beforeAfterCases).values({
        id: randomUUID(),
        slug: `unconsented-case-${randomUUID()}`,
        specialtyId: specialty!.id,
        title: { az: 'Test', en: 'Test' },
        clinicalContext: { az: 'Test', en: 'Test' },
        beforeImageUrl: '/media/pilot/case-1-before.jpg',
        afterImageUrl: '/media/pilot/case-1-after.jpg',
        patientConsentDocumented: false,
        isPublished: true,
      })
    ).rejects.toThrow();
  });

  it('enforces PostgreSQL CHECK constraint for review ratings between 1 and 5', async () => {
    const db = getDb();

    await expect(
      db.insert(patientReviews).values({
        id: randomUUID(),
        authorDisplayName: 'Invalid R.',
        rating: 6,
        quote: { az: 'Test' },
        reviewedAt: '2026-11-01',
      })
    ).rejects.toThrow();
  });

  it('enforces atomic PostgreSQL fixed-window rate limiting', async () => {
    const db = getDb();
    const ipHmac = `test-ip-${randomUUID()}`;
    const endpoint = 'test-appointments';

    const r1 = await checkRateLimit({ endpoint, ipHmac, limit: 2, windowSeconds: 60 }, db);
    const r2 = await checkRateLimit({ endpoint, ipHmac, limit: 2, windowSeconds: 60 }, db);
    const r3 = await checkRateLimit({ endpoint, ipHmac, limit: 2, windowSeconds: 60 }, db);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);

    // Clean up test rate-limit row
    await db.execute(
      sql`DELETE FROM rate_limit_buckets WHERE bucket_key LIKE ${`${endpoint}:${ipHmac}:%`}`
    );
  });

  it('returns 200 healthy status from GET /api/health without exposing secrets', async () => {
    const res = await getHealth();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ status: 'ok', database: 'connected' });
  });
});
