import { requireDoctorApiAuth } from '@/lib/auth/clinician-session';
import { invalidateClinicMediaCache } from '@/lib/cache/public-read-cache';
import { createClinicianMediaItem, listClinicianMediaItems } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request) {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const items = await listClinicianMediaItems();
    return clinicianJson({ ok: true, data: items });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/media');
  }
}

export async function POST(request: Request) {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as unknown;
    const created = await createClinicianMediaItem(body);
    invalidateClinicMediaCache();
    return clinicianJson({ ok: true, data: created }, 201);
  } catch (error) {
    return handleClinicianRouteError(error, 'POST /api/clinician/media');
  }
}
