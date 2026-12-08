import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { updateClinicianAppointmentStatus } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as unknown;
    const updated = await updateClinicianAppointmentStatus(id, body, undefined, {
      role: auth.session.role,
    });
    return clinicianJson({ ok: true, data: updated });
  } catch (error) {
    return handleClinicianRouteError(error, 'PATCH /api/clinician/appointments/[id]');
  }
}
