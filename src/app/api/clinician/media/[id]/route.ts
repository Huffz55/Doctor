import { requireDoctorApiAuth } from '@/lib/auth/clinician-session';
import { invalidateClinicMediaCache } from '@/lib/cache/public-read-cache';
import { deleteClinicianMediaItem, updateClinicianMediaItem } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as unknown;
    const updated = await updateClinicianMediaItem(id, body);
    invalidateClinicMediaCache();
    return clinicianJson({ ok: true, data: updated });
  } catch (error) {
    return handleClinicianRouteError(error, 'PATCH /api/clinician/media/[id]');
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const deleted = await deleteClinicianMediaItem(id);
    invalidateClinicMediaCache();
    return clinicianJson({ ok: true, data: deleted });
  } catch (error) {
    return handleClinicianRouteError(error, 'DELETE /api/clinician/media/[id]');
  }
}
