import { requireDoctorApiAuth } from '@/lib/auth/clinician-session';
import { getClinicianAnalytics, parseAnalyticsRange } from '@/modules/clinician/analytics';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request) {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(request.url);
    const range = parseAnalyticsRange(url.searchParams.get('range'));
    const data = await getClinicianAnalytics(range);
    return clinicianJson({ ok: true, data });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/analytics');
  }
}
