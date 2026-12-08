import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { getClinicianDashboardData } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const data = await getClinicianDashboardData(undefined, auth.session.role);
    if (auth.session.role === 'coordinator') {
      return clinicianJson({
        ok: true,
        data: {
          role: 'coordinator',
          appointments: data.appointments.map((appt) => ({
            id: appt.id,
            referenceCode: appt.referenceCode,
            status: appt.status,
            consultationType: appt.consultationType,
            locationName: appt.locationName,
            city: appt.city,
            specialtyTitle: appt.specialtyTitle,
            preferredDate: appt.preferredDate,
            preferredTimeWindow: appt.preferredTimeWindow,
            patientName: appt.patientName,
            patientPhone: appt.patientPhone,
            patientLocale: appt.patientLocale,
            patientRequestType: appt.patientRequestType,
            patientRequestedDate: appt.patientRequestedDate,
            patientRequestNote: appt.patientRequestNote,
            phoneHash: appt.phoneHash,
            retentionExpiresAt: appt.retentionExpiresAt,
            createdAt: appt.createdAt,
          })),
        },
      });
    }

    return clinicianJson({
      ok: true,
      data: {
        role: 'doctor',
        clinicianDisclaimer: data.clinicianDisclaimer,
        appointments: data.appointments,
        standaloneIntakes: data.standaloneIntakes,
      },
    });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/appointments');
  }
}
