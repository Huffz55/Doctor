import { NextResponse } from 'next/server';
import { CLINICIAN_SESSION_COOKIE, getClinicianSession } from '@/lib/auth/clinician-session';
import { getGalleryMediaAssetForDelivery } from '@/modules/clinician';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const cookieHeader = request.headers.get('cookie') ?? '';
  const hasSessionCookie = cookieHeader.includes(CLINICIAN_SESSION_COOKIE);
  const session = hasSessionCookie ? await getClinicianSession().catch(() => null) : null;

  const asset = await getGalleryMediaAssetForDelivery(id, {
    isClinician: Boolean(session),
  });

  if (!asset) {
    return NextResponse.json(
      { ok: false, code: 'NOT_FOUND' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return new NextResponse(new Uint8Array(asset.bytes), {
    status: 200,
    headers: {
      'Content-Type': asset.mimeType,
      'Content-Length': String(asset.bytes.byteLength),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': asset.isPublic
        ? 'public, max-age=86400, stale-while-revalidate=604800'
        : 'private, no-store',
    },
  });
}
