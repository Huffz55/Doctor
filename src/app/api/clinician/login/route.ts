import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  authenticateClinicianPassword,
  buildClinicianSessionCookieOptions,
  CLINICIAN_NO_STORE_HEADERS,
  createClinicianSessionToken,
} from '@/lib/auth/clinician-session';
import { computeIpHmac } from '@/lib/crypto/blind-index';
import { extractClientIp, verifyRequestOrigin } from '@/lib/security/origin-check';
import { checkRateLimit } from '@/lib/security/rate-limit';

const LoginBodySchema = z.object({
  password: z.string().min(1).max(256),
});

const LOGIN_RATE_LIMIT = {
  endpoint: 'clinician_login',
  limit: 5,
  windowSeconds: 15 * 60,
} as const;

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifyRequestOrigin(request)) {
    return NextResponse.json(
      { ok: false, code: 'ORIGIN_FORBIDDEN' },
      { status: 403, headers: CLINICIAN_NO_STORE_HEADERS }
    );
  }

  const clientIp = extractClientIp(request);
  const ipHmac = computeIpHmac(clientIp);
  const rate = await checkRateLimit({
    endpoint: LOGIN_RATE_LIMIT.endpoint,
    ipHmac,
    limit: LOGIN_RATE_LIMIT.limit,
    windowSeconds: LOGIN_RATE_LIMIT.windowSeconds,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Çox sayda uğursuz cəhd. Zəhmət olmasa 15 dəqiqə sonra yenidən cəhd edin.',
      },
      {
        status: 429,
        headers: {
          ...CLINICIAN_NO_STORE_HEADERS,
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: 'INVALID_JSON', message: 'Sorğu formatı yanlışdır' },
      { status: 400, headers: CLINICIAN_NO_STORE_HEADERS }
    );
  }

  const parsed = LoginBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: 'VALIDATION_FAILED', message: 'Şifrə daxil edilməlidir' },
      { status: 400, headers: CLINICIAN_NO_STORE_HEADERS }
    );
  }

  const role = authenticateClinicianPassword(parsed.data.password);
  if (!role) {
    return NextResponse.json(
      { ok: false, code: 'INVALID_CREDENTIALS', message: 'Şifrə yanlışdır' },
      { status: 401, headers: CLINICIAN_NO_STORE_HEADERS }
    );
  }

  const { token, session } = createClinicianSessionToken({ role });
  const cookieOpts = buildClinicianSessionCookieOptions({
    requestProtocol:
      request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol.replace(':', ''),
  });

  const response = NextResponse.json(
    { ok: true, data: { expiresAt: session.expiresAt, role: session.role } },
    { status: 200, headers: CLINICIAN_NO_STORE_HEADERS }
  );
  response.cookies.set(cookieOpts.name, token, {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
    secure: cookieOpts.secure,
    maxAge: cookieOpts.maxAge,
  });

  return response;
}
