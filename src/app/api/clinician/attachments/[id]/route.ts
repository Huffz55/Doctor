import { NextResponse } from 'next/server';
import { requireDoctorApiAuth } from '@/lib/auth/clinician-session';
import { getDecryptedClinicianAttachment } from '@/modules/clinician';
import { handleClinicianRouteError } from '@/modules/clinician/http';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const auth = await requireDoctorApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const attachment = await getDecryptedClinicianAttachment(id);

    const isPdf = attachment.mimeType === 'application/pdf';
    const headers: Record<string, string> = {
      'Content-Type': attachment.mimeType,
      'Content-Length': String(attachment.bytes.byteLength),
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Disposition': isPdf ? 'attachment; filename="pasiyent-senedi.pdf"' : 'inline',
      ...(isPdf ? { 'Content-Security-Policy': 'sandbox' } : {}),
    };

    return new NextResponse(new Uint8Array(attachment.bytes), {
      status: 200,
      headers,
    });
  } catch (error) {
    return handleClinicianRouteError(error, 'GET /api/clinician/attachments/[id]');
  }
}
