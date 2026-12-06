import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { invalidateSchedulingCache } from '@/lib/cache/public-read-cache';
import { deleteClinicianRegionalSchedule } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const deleted = await deleteClinicianRegionalSchedule(id);
    invalidateSchedulingCache();
    return clinicianJson({ ok: true, data: deleted });
  } catch (error) {
    return handleClinicianRouteError(error, 'DELETE /api/clinician/regional-schedules/[id]');
  }
}
