import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { getClinicianDashboardData } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const data = await getClinicianDashboardData();
    return clinicianJson({
      ok: true,
      data: {
        clinicianDisclaimer: data.clinicianDisclaimer,
        appointments: data.appointments,
        standaloneIntakes: data.standaloneIntakes,
      },
    });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/appointments');
  }
}
