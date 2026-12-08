import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';
import { deleteClinicianWaitlistEntry, updateClinicianWaitlistStatus } from '@/modules/waitlist';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as unknown;
    const updated = await updateClinicianWaitlistStatus(id, body);
    return clinicianJson({ ok: true, data: updated });
  } catch (error) {
    return handleClinicianRouteError(error, 'PATCH /api/clinician/waitlist/[id]');
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const deleted = await deleteClinicianWaitlistEntry(id);
    return clinicianJson({ ok: true, data: deleted });
  } catch (error) {
    return handleClinicianRouteError(error, 'DELETE /api/clinician/waitlist/[id]');
  }
}
