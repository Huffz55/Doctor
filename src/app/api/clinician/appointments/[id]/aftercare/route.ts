import { requireDoctorApiAuth } from '@/lib/auth/clinician-session';
import {
  AftercareError,
  createAppointmentAftercareSheet,
  listAppointmentAftercareSheets,
} from '@/modules/aftercare';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const sheets = await listAppointmentAftercareSheets(id);
    return clinicianJson({ ok: true, data: sheets });
  } catch (error) {
    if (error instanceof AftercareError) {
      return clinicianJson(
        { ok: false, code: error.code, message: error.message },
        error.statusCode
      );
    }
    return handleClinicianRouteError(error, 'GET /api/clinician/appointments/[id]/aftercare');
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as unknown;
    const origin = new URL(request.url).origin;
    const created = await createAppointmentAftercareSheet(id, body, { origin });
    return clinicianJson({ ok: true, data: created }, 201);
  } catch (error) {
    if (error instanceof AftercareError) {
      return clinicianJson(
        { ok: false, code: error.code, message: error.message },
        error.statusCode
      );
    }
    return handleClinicianRouteError(error, 'POST /api/clinician/appointments/[id]/aftercare');
  }
}
