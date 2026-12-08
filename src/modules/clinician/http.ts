import { NextResponse } from 'next/server';
import { CLINICIAN_NO_STORE_HEADERS } from '@/lib/auth/clinician-session';
import { ClinicianOperationError } from './errors';

export function clinicianJson(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: {
      ...CLINICIAN_NO_STORE_HEADERS,
      ...extraHeaders,
    },
  });
}

export function handleClinicianRouteError(error: unknown, contextLabel: string): NextResponse {
  if (error instanceof ClinicianOperationError) {
    return clinicianJson({ ok: false, code: error.code, message: error.message }, error.statusCode);
  }
  console.error(`Unhandled error in ${contextLabel}:`, error);
  return clinicianJson(
    { ok: false, code: 'INTERNAL_ERROR', message: 'Daxili server xətası baş verdi' },
    500
  );
}
