import { asc, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { blockedDates } from '@/lib/db/schema';
import {
  BLOCKED_DATE_SCOPES,
  doesBlockedScopeApplyToConsultation,
  expandIsoDateRange,
  getBakuIsoDate,
  type BlockedDateItem,
  type BlockedDateScope,
} from '@/lib/scheduling/clinic-dates';
import { ClinicianOperationError } from '@/modules/clinician/errors';

export const MAX_BLOCKED_RANGE_DAYS = 30;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const CreateBlockedDatesSchema = z
  .object({
    date: z.string().trim().regex(ISO_DATE_REGEX, 'Tarix düzgün formatda olmalıdır').optional(),
    startDate: z.string().trim().regex(ISO_DATE_REGEX, 'Başlanğıc tarixi düzgün deyil').optional(),
    endDate: z
      .string()
      .trim()
      .regex(ISO_DATE_REGEX, 'Bitmə tarixi düzgün deyil')
      .nullable()
      .optional(),
    scope: z.enum(BLOCKED_DATE_SCOPES).default('all'),
    reason: z.string().trim().max(160, 'Səbəb ən çox 160 simvol ola bilər').default(''),
  })
  .refine((v) => Boolean(v.startDate || v.date), {
    message: 'Tarix seçilməlidir',
    path: ['startDate'],
  });

export async function listUpcomingBlockedDates(opts?: {
  db?: DrizzleDb;
  now?: Date;
}): Promise<BlockedDateItem[]> {
  const db = opts?.db ?? getDb();
  const todayIso = getBakuIsoDate(opts?.now ?? new Date());

  const rows = await db
    .select()
    .from(blockedDates)
    .where(gte(blockedDates.date, todayIso))
    .orderBy(asc(blockedDates.date));

  return rows.map((row) => ({
    id: row.id,
    date: row.date,
    scope: row.scope as BlockedDateScope,
    reason: row.reason,
  }));
}

export async function findBlockedDateConflict(
  dateIso: string,
  consultationType: 'in_clinic' | 'regional' | 'online',
  db: DrizzleDb = getDb()
): Promise<BlockedDateItem | null> {
  const [row] = await db.select().from(blockedDates).where(eq(blockedDates.date, dateIso)).limit(1);

  if (!row) return null;
  const scope = row.scope as BlockedDateScope;
  if (!doesBlockedScopeApplyToConsultation(scope, consultationType)) {
    return null;
  }

  return {
    id: row.id,
    date: row.date,
    scope,
    reason: row.reason,
  };
}

export async function createClinicianBlockedDates(
  rawInput: unknown,
  opts?: { db?: DrizzleDb; now?: Date }
): Promise<BlockedDateItem[]> {
  const parsed = CreateBlockedDatesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Tarix məlumatları düzgün deyil'
    );
  }

  const db = opts?.db ?? getDb();
  const now = opts?.now ?? new Date();
  const todayIso = getBakuIsoDate(now);
  const startDate = parsed.data.startDate ?? parsed.data.date!;
  const endDate = parsed.data.endDate ?? startDate;

  if (startDate < todayIso) {
    throw new ClinicianOperationError('PAST_DATE', 400, 'Keçmiş tarixi bağlamaq mümkün deyil');
  }

  let dates: string[];
  try {
    dates = expandIsoDateRange(startDate, endDate, MAX_BLOCKED_RANGE_DAYS);
  } catch (error) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      error instanceof Error ? error.message : 'Tarix aralığı düzgün deyil'
    );
  }

  const results: BlockedDateItem[] = [];
  for (const dateIso of dates) {
    const [saved] = await db
      .insert(blockedDates)
      .values({
        date: dateIso,
        scope: parsed.data.scope,
        reason: parsed.data.reason,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: blockedDates.date,
        set: {
          scope: parsed.data.scope,
          reason: parsed.data.reason,
        },
      })
      .returning();

    if (saved) {
      results.push({
        id: saved.id,
        date: saved.date,
        scope: saved.scope as BlockedDateScope,
        reason: saved.reason,
      });
    }
  }

  return results;
}

export async function deleteClinicianBlockedDate(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış tarix identifikatoru');
  }

  const deleted = await db
    .delete(blockedDates)
    .where(eq(blockedDates.id, id))
    .returning({ id: blockedDates.id });

  if (!deleted[0]) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Qeyd tapılmadı');
  }

  return deleted[0];
}
