import { NextResponse } from 'next/server';
import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { getDecryptedClinicianAttachment } from '@/modules/clinician';
import { handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const attachment = await getDecryptedClinicianAttachment(id);

    return new NextResponse(new Uint8Array(attachment.bytes), {
      status: 200,
      headers: {
        'Content-Type': attachment.mimeType,
        'Content-Length': String(attachment.bytes.byteLength),
        'Cache-Control': 'no-store, private',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Disposition': 'inline',
      },
    });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/attachments/[id]');
  }
}
