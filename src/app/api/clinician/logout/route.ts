import { NextResponse } from 'next/server';
import {
  buildClinicianSessionCookieOptions,
  CLINICIAN_NO_STORE_HEADERS,
} from '@/lib/auth/clinician-session';
import { verifyRequestOrigin } from '@/lib/security/origin-check';

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifyRequestOrigin(request)) {
    return NextResponse.json(
      { ok: false, code: 'ORIGIN_FORBIDDEN' },
      { status: 403, headers: CLINICIAN_NO_STORE_HEADERS }
    );
  }

  const cookieOpts = buildClinicianSessionCookieOptions({
    requestProtocol:
      request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol.replace(':', ''),
    clear: true,
  });

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: CLINICIAN_NO_STORE_HEADERS }
  );
  response.cookies.set(cookieOpts.name, '', {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
    secure: cookieOpts.secure,
    maxAge: 0,
  });

  return response;
}
