import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';
import { createReviewInviteForAppointment, ReviewInviteError } from '@/modules/reviews/invites';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const origin = new URL(request.url).origin;
    const created = await createReviewInviteForAppointment(id, { origin });
    return clinicianJson({ ok: true, data: created }, 201);
  } catch (error) {
    if (error instanceof ReviewInviteError) {
      return clinicianJson(
        { ok: false, code: error.code, message: error.message },
        error.statusCode
      );
    }
    return handleClinicianRouteError(error, 'POST /api/clinician/appointments/[id]/review-invite');
  }
}
