import { after, NextResponse } from 'next/server';
import { extractClientIp, verifyRequestOrigin } from '@/lib/security/origin-check';
import { processIntakeAssessmentAsync } from '@/modules/ai-assist';
import { IntakeError, submitPreVisitIntake } from '@/modules/intake';

const MAX_BODY_BYTES = 64 * 1024;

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
    const result = await submitPreVisitIntake(body, {
      clientIp: extractClientIp(request),
    });

    // Non-blocking background AI clinician brief generation:
    // Patient receives HTTP 201 immediately and NEVER sees AI output.
    after(async () => {
      await processIntakeAssessmentAsync(
        result.asyncJob.intakeSubmissionId,
        result.asyncJob.snapshot,
        result.asyncJob.knownPii
      );
    });

    return NextResponse.json(
      { ok: true, data: result.publicResponse },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof IntakeError) {
      const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
      if (error.retryAfterSeconds) {
        headers['Retry-After'] = String(error.retryAfterSeconds);
      }
      return NextResponse.json(
        {
          ok: false,
          code: error.code,
          fieldErrors: error.fieldErrors,
        },
        { status: error.statusCode, headers }
      );
    }

    console.error('Unhandled error in POST /api/intake:', error);
    return NextResponse.json(
      { ok: false, code: 'INTERNAL_ERROR' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
