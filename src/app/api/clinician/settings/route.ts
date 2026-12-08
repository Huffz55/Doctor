import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import {
  invalidateClinicSettingsCache,
  invalidateSchedulingCache,
} from '@/lib/cache/public-read-cache';
import { getClinicianSettings, updateClinicianSettings } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const settings = await getClinicianSettings();
    return clinicianJson({ ok: true, data: settings });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/settings');
  }
}

export async function PATCH(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as unknown;
    const updated = await updateClinicianSettings(body);
    invalidateClinicSettingsCache();
    invalidateSchedulingCache();
    return clinicianJson({ ok: true, data: updated });
  } catch (error) {
    return handleClinicianRouteError(error, 'PATCH /api/clinician/settings');
  }
}
