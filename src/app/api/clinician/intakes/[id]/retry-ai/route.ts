import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { retryClinicianIntakeAi } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const assessment = await retryClinicianIntakeAi(id);
    return clinicianJson({ ok: true, data: assessment });
  } catch (error) {
    return handleClinicianRouteError(error, 'POST /api/clinician/intakes/[id]/retry-ai');
  }
}
