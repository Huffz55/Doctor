import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';
import { listClinicianWaitlist } from '@/modules/waitlist';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const data = await listClinicianWaitlist();
    return clinicianJson({ ok: true, data });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/waitlist');
  }
}
