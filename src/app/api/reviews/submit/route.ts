import { NextResponse } from 'next/server';
import { extractClientIp, verifyRequestOrigin } from '@/lib/security/origin-check';
import { ReviewInviteError, submitVerifiedPatientReview } from '@/modules/reviews/invites';

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifyRequestOrigin(request)) {
    return NextResponse.json(
      { ok: false, code: 'ORIGIN_FORBIDDEN' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json({ ok: false, code: 'INVALID_BODY' }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, code: 'PAYLOAD_TOO_LARGE' }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ ok: false, code: 'INVALID_JSON' }, { status: 400 });
  }

  try {
    const result = await submitVerifiedPatientReview(body, extractClientIp(request));
    return NextResponse.json(
      { ok: true, data: result },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof ReviewInviteError) {
      const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
      if (error.retryAfterSeconds) {
        headers['Retry-After'] = String(error.retryAfterSeconds);
      }
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: error.statusCode, headers }
      );
    }
    console.error('Unhandled error in POST /api/reviews/submit:', error);
    return NextResponse.json(
      { ok: false, code: 'INTERNAL_ERROR' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
