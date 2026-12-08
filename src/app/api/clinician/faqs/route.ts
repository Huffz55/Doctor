import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { invalidatePublicCmsCache } from '@/lib/cache/public-read-cache';
import { createClinicianFaq, listClinicianFaqs } from '@/modules/clinician';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const items = await listClinicianFaqs();
    return clinicianJson({ ok: true, data: items });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/faqs');
  }
}

export async function POST(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as unknown;
    const created = await createClinicianFaq(body);
    invalidatePublicCmsCache();
    return clinicianJson({ ok: true, data: created }, 201);
  } catch (error) {
    return handleClinicianRouteError(error, 'POST /api/clinician/faqs');
  }
}
