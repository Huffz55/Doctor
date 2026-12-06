import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { invalidateSchedulingCache } from '@/lib/cache/public-read-cache';
import {
  createClinicianRegionalSchedule,
  listClinicianRegionalSchedules,
} from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const data = await listClinicianRegionalSchedules();
    return clinicianJson({ ok: true, data });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/regional-schedules');
  }
}

export async function POST(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as unknown;
    const created = await createClinicianRegionalSchedule(body);
    invalidateSchedulingCache();
    return clinicianJson({ ok: true, data: created }, 201);
  } catch (error) {
    return handleClinicianRouteError(error, 'POST /api/clinician/regional-schedules');
  }
}
