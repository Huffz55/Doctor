import { lt, sql } from 'drizzle-orm';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { rateLimitBuckets } from '@/lib/db/schema';

export interface RateLimitInput {
  endpoint: string;
  ipHmac: string;
  limit: number;
  windowSeconds: number;
  now?: Date;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  input: RateLimitInput,
  db: DrizzleDb = getDb()
): Promise<RateLimitResult> {
  const nowMs = (input.now ?? new Date()).getTime();
  const windowMs = input.windowSeconds * 1000;
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const windowEndMs = windowStartMs + windowMs;
  const windowExpiresAt = new Date(windowEndMs);
  const bucketKey = `${input.endpoint}:${input.ipHmac}:${windowStartMs}`;

  const [row] = await db
    .insert(rateLimitBuckets)
    .values({
      bucketKey,
      hitCount: 1,
      windowExpiresAt,
      updatedAt: new Date(nowMs),
    })
    .onConflictDoUpdate({
      target: rateLimitBuckets.bucketKey,
      set: {
        hitCount: sql`${rateLimitBuckets.hitCount} + 1`,
        updatedAt: new Date(nowMs),
      },
    })
    .returning({ hitCount: rateLimitBuckets.hitCount });

  const hits = row?.hitCount ?? 1;
  const allowed = hits <= input.limit;
  const remaining = Math.max(0, input.limit - hits);
  const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((windowEndMs - nowMs) / 1000));

  return {
    allowed,
    remaining,
    retryAfterSeconds,
  };
}

export async function purgeExpiredRateLimitBuckets(
  db: DrizzleDb = getDb(),
  now: Date = new Date()
): Promise<number> {
  const deleted = await db
    .delete(rateLimitBuckets)
    .where(lt(rateLimitBuckets.windowExpiresAt, now))
    .returning({ bucketKey: rateLimitBuckets.bucketKey });
  return deleted.length;
}
