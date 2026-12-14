import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { getServerEnv } from '@/lib/env';
import {
  computeClinicianCalendarFeedToken,
  isGoogleCalendarConfigured,
} from '@/modules/calendar/google-calendar';
import { clinicianJson } from '@/modules/clinician/http';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  const env = getServerEnv();
  const token = computeClinicianCalendarFeedToken(env.CLINIC_HMAC_SECRET);
  const feedPath = `/api/clinician/calendar-feed?token=${token}`;

  return clinicianJson({
    ok: true,
    data: {
      feedPath,
      googleCalendarConfigured: isGoogleCalendarConfigured(),
    },
  });
}
