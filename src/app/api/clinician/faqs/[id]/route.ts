import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { invalidatePublicCmsCache } from '@/lib/cache/public-read-cache';
import { deleteClinicianFaq, updateClinicianFaq } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as unknown;
    const updated = await updateClinicianFaq(id, body);
    invalidatePublicCmsCache();
    return clinicianJson({ ok: true, data: updated });
  } catch (error) {
    return handleClinicianRouteError(error, 'PATCH /api/clinician/faqs/[id]');
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const deleted = await deleteClinicianFaq(id);
    invalidatePublicCmsCache();
    return clinicianJson({ ok: true, data: deleted });
  } catch (error) {
    return handleClinicianRouteError(error, 'DELETE /api/clinician/faqs/[id]');
  }
}
