import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { invalidateSchedulingCache } from '@/lib/cache/public-read-cache';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';
import {
  createClinicianBlockedDates,
  deleteClinicianBlockedDate,
  listUpcomingBlockedDates,
} from '@/modules/scheduling/blocked-dates';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const data = await listUpcomingBlockedDates();
    return clinicianJson({ ok: true, data });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/blocked-dates');
  }
}

export async function POST(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as unknown;
    const created = await createClinicianBlockedDates(body);
    invalidateSchedulingCache();
    return clinicianJson({ ok: true, data: created }, 201);
  } catch (error) {
    return handleClinicianRouteError(error, 'POST /api/clinician/blocked-dates');
  }
}

export async function DELETE(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(request.url);
    let id = url.searchParams.get('id') ?? '';
    if (!id) {
      try {
        const body = (await request.json()) as { id?: string };
        id = typeof body?.id === 'string' ? body.id : '';
      } catch {
        id = '';
      }
    }
    const deleted = await deleteClinicianBlockedDate(id);
    invalidateSchedulingCache();
    return clinicianJson({ ok: true, data: deleted });
  } catch (error) {
    return handleClinicianRouteError(error, 'DELETE /api/clinician/blocked-dates');
  }
}
