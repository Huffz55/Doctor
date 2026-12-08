import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/env';
import { verifyRequestOrigin } from '@/lib/security/origin-check';

export const CLINICIAN_SESSION_COOKIE = 'clinic_session';
export const CLINICIAN_SESSION_TTL_SECONDS = 12 * 60 * 60;

export const CLINICIAN_NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
} as const;

export type ClinicianRole = 'doctor' | 'coordinator';

export interface ClinicianSession {
  role: ClinicianRole;
  issuedAt: number;
  expiresAt: number;
  sessionId: string;
}

interface SessionTokenPayload {
  role: ClinicianRole | 'clinician';
  iat: number;
  exp: number;
  jti: string;
}

function sha256Digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function signPayload(payloadB64: string, hmacSecret: string): Buffer {
  return createHmac('sha256', hmacSecret)
    .update(`clinician-session-v1:${payloadB64}`, 'utf8')
    .digest();
}

/**
 * Constant-time password verification comparing SHA-256 digests so
 * password length never leaks via timing differences.
 */
export function verifyClinicianPassword(inputPassword: string, expectedPassword?: string): boolean {
  const target = expectedPassword ?? getServerEnv().CLINICIAN_ADMIN_PASSWORD;
  if (!inputPassword || !target) {
    return false;
  }
  const inputDigest = sha256Digest(inputPassword);
  const targetDigest = sha256Digest(target);
  return timingSafeEqual(inputDigest, targetDigest);
}

export function authenticateClinicianPassword(
  inputPassword: string,
  opts?: { doctorPassword?: string; coordinatorPassword?: string }
): ClinicianRole | null {
  if (!inputPassword) {
    return null;
  }
  const env =
    opts?.doctorPassword === undefined || opts?.coordinatorPassword === undefined
      ? getServerEnv()
      : null;
  const doctorTarget = opts?.doctorPassword ?? env!.CLINICIAN_ADMIN_PASSWORD;
  const coordinatorTarget = opts?.coordinatorPassword ?? env!.COORDINATOR_PASSWORD;

  if (doctorTarget && verifyClinicianPassword(inputPassword, doctorTarget)) {
    return 'doctor';
  }
  if (coordinatorTarget && verifyClinicianPassword(inputPassword, coordinatorTarget)) {
    return 'coordinator';
  }
  return null;
}

export function createClinicianSessionToken(opts?: {
  role?: ClinicianRole;
  hmacSecret?: string;
  now?: Date;
  ttlSeconds?: number;
  sessionId?: string;
}): { token: string; session: ClinicianSession } {
  const hmacSecret = opts?.hmacSecret ?? getServerEnv().CLINIC_HMAC_SECRET;
  const nowSec = Math.floor((opts?.now ?? new Date()).getTime() / 1000);
  const ttl = opts?.ttlSeconds ?? CLINICIAN_SESSION_TTL_SECONDS;
  const sessionId = opts?.sessionId ?? randomUUID();
  const role: ClinicianRole = opts?.role ?? 'doctor';

  const payload: SessionTokenPayload = {
    role,
    iat: nowSec,
    exp: nowSec + ttl,
    jti: sessionId,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signatureB64 = signPayload(payloadB64, hmacSecret).toString('base64url');

  return {
    token: `v1.${payloadB64}.${signatureB64}`,
    session: {
      role,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
      sessionId: payload.jti,
    },
  };
}

export function verifyClinicianSessionToken(
  token: string | null | undefined,
  opts?: { hmacSecret?: string; now?: Date }
): ClinicianSession | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [version, payloadB64, sigB64] = parts;
  if (version !== 'v1' || !payloadB64 || !sigB64) {
    return null;
  }

  const hmacSecret = opts?.hmacSecret ?? getServerEnv().CLINIC_HMAC_SECRET;
  const expectedSig = signPayload(payloadB64, hmacSecret);

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }

  if (providedSig.length !== expectedSig.length || !timingSafeEqual(providedSig, expectedSig)) {
    return null;
  }

  let parsed: unknown;
  try {
    const json = Buffer.from(payloadB64, 'base64url').toString('utf8');
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') {
    return null;
  }

  const candidate = parsed as Partial<SessionTokenPayload>;
  const resolvedRole: ClinicianRole | null =
    candidate.role === 'doctor' || candidate.role === 'clinician'
      ? 'doctor'
      : candidate.role === 'coordinator'
        ? 'coordinator'
        : null;
  if (
    !resolvedRole ||
    typeof candidate.iat !== 'number' ||
    !Number.isFinite(candidate.iat) ||
    typeof candidate.exp !== 'number' ||
    !Number.isFinite(candidate.exp) ||
    typeof candidate.jti !== 'string' ||
    candidate.jti.length === 0
  ) {
    return null;
  }

  const nowSec = Math.floor((opts?.now ?? new Date()).getTime() / 1000);
  if (nowSec >= candidate.exp || candidate.iat > nowSec + 60) {
    return null;
  }

  return {
    role: resolvedRole,
    issuedAt: candidate.iat,
    expiresAt: candidate.exp,
    sessionId: candidate.jti,
  };
}

export function buildClinicianSessionCookieOptions(opts?: {
  nodeEnv?: string;
  appUrl?: string;
  requestProtocol?: string | null;
  clear?: boolean;
}) {
  const needsEnv = opts?.nodeEnv === undefined || opts?.appUrl === undefined;
  const env = needsEnv ? getServerEnv() : null;
  const nodeEnv = opts?.nodeEnv ?? env!.NODE_ENV;
  const appUrl = opts?.appUrl ?? env!.APP_URL;
  const isHttps = appUrl.startsWith('https://') || opts?.requestProtocol?.toLowerCase() === 'https';

  return {
    name: CLINICIAN_SESSION_COOKIE,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: nodeEnv === 'production' && isHttps,
    maxAge: opts?.clear ? 0 : CLINICIAN_SESSION_TTL_SECONDS,
  };
}

function extractCookieValueFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const segments = cookieHeader.split(';');
  for (const segment of segments) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex === -1) continue;
    const key = segment.slice(0, eqIndex).trim();
    if (key === name) {
      return decodeURIComponent(segment.slice(eqIndex + 1).trim());
    }
  }
  return null;
}

export async function getClinicianSession(): Promise<ClinicianSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CLINICIAN_SESSION_COOKIE)?.value;
  return verifyClinicianSessionToken(token);
}

export async function requireClinicianSession(): Promise<ClinicianSession> {
  const session = await getClinicianSession();
  if (!session) {
    redirect('/clinician/login');
  }
  return session;
}

export async function requireClinicianApiAuth(
  request: Request,
  opts?: { requireOrigin?: boolean }
): Promise<{ ok: true; session: ClinicianSession } | { ok: false; response: NextResponse }> {
  const isMutating = request.method !== 'GET' && request.method !== 'HEAD';
  if (isMutating && opts?.requireOrigin !== false && !verifyRequestOrigin(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, code: 'ORIGIN_FORBIDDEN' },
        { status: 403, headers: CLINICIAN_NO_STORE_HEADERS }
      ),
    };
  }

  let token = extractCookieValueFromHeader(request.headers.get('cookie'), CLINICIAN_SESSION_COOKIE);
  if (!token) {
    try {
      const cookieStore = await cookies();
      token = cookieStore.get(CLINICIAN_SESSION_COOKIE)?.value ?? null;
    } catch {
      token = null;
    }
  }

  const session = verifyClinicianSessionToken(token);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, code: 'UNAUTHORIZED' },
        { status: 401, headers: CLINICIAN_NO_STORE_HEADERS }
      ),
    };
  }

  return { ok: true, session };
}

export async function requireDoctorApiAuth(
  request: Request,
  opts?: { requireOrigin?: boolean }
): Promise<{ ok: true; session: ClinicianSession } | { ok: false; response: NextResponse }> {
  const auth = await requireClinicianApiAuth(request, opts);
  if (!auth.ok) {
    return auth;
  }
  if (auth.session.role !== 'doctor') {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          code: 'FORBIDDEN',
          message: 'Bu bölmə yalnız həkim girişi üçün əlçatandır.',
        },
        { status: 403, headers: CLINICIAN_NO_STORE_HEADERS }
      ),
    };
  }
  return auth;
}
