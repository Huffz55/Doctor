import { after, NextResponse } from 'next/server';
import {
  AttachmentValidationError,
  MAX_ATTACHMENTS_PER_INTAKE,
  MAX_PDF_ATTACHMENT_BYTES,
  validateAttachmentBuffer,
  type ValidatedAttachment,
} from '@/lib/media/image-validation';
import { extractClientIp, verifyRequestOrigin } from '@/lib/security/origin-check';
import { processIntakeAssessmentAsync } from '@/modules/ai-assist';
import { IntakeError, submitPreVisitIntake } from '@/modules/intake';
import { getResolvedClinicConfig } from '@/modules/site-config';

const MAX_TEXT_ONLY_JSON_BYTES = 64 * 1024;
const MAX_JSON_WITH_ATTACHMENTS_BYTES = 21 * 1024 * 1024;
const MAX_MULTIPART_TOTAL_BYTES = 16 * 1024 * 1024;

function noStoreJson(body: unknown, status: number, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

async function parseMultipartIntake(request: Request): Promise<{
  payload: unknown;
  attachments: ValidatedAttachment[];
}> {
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_TOTAL_BYTES) {
    throw new IntakeError('ATTACHMENT_TOO_LARGE', 413, 'Multipart payload exceeds size limit');
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw new IntakeError('VALIDATION_FAILED', 400, 'Invalid multipart form data');
  }

  const rawPayload = formData.get('payload');
  if (
    typeof rawPayload !== 'string' ||
    Buffer.byteLength(rawPayload, 'utf8') > MAX_TEXT_ONLY_JSON_BYTES
  ) {
    throw new IntakeError('VALIDATION_FAILED', 400, 'Invalid intake payload field');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawPayload);
  } catch {
    throw new IntakeError('VALIDATION_FAILED', 400, 'Malformed intake payload JSON');
  }

  let angles: string[] = [];
  const rawAngles = formData.get('angles');
  if (typeof rawAngles === 'string' && rawAngles.trim().length > 0) {
    try {
      const parsedAngles = JSON.parse(rawAngles);
      if (Array.isArray(parsedAngles)) {
        angles = parsedAngles.map((item) => String(item));
      }
    } catch {
      angles = [];
    }
  }

  const photoEntries = formData
    .getAll('photos')
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (photoEntries.length > MAX_ATTACHMENTS_PER_INTAKE) {
    throw new IntakeError(
      'TOO_MANY_ATTACHMENTS',
      400,
      `At most ${MAX_ATTACHMENTS_PER_INTAKE} photos allowed`,
      { photos: 'too_many_attachments' }
    );
  }

  const attachments: ValidatedAttachment[] = [];
  for (let i = 0; i < photoEntries.length; i++) {
    const file = photoEntries[i]!;
    if (file.size > MAX_PDF_ATTACHMENT_BYTES) {
      throw new IntakeError('ATTACHMENT_TOO_LARGE', 400, 'Attachment exceeds size limit', {
        photos: 'attachment_too_large',
      });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    try {
      attachments.push(
        validateAttachmentBuffer(buffer, {
          declaredMime: file.type || null,
          angleLabel: angles[i] ?? 'overview',
        })
      );
    } catch (err) {
      if (err instanceof AttachmentValidationError) {
        const mappedCode =
          err.code === 'ATTACHMENT_TOO_LARGE'
            ? 'ATTACHMENT_TOO_LARGE'
            : err.code === 'TOO_MANY_ATTACHMENTS'
              ? 'TOO_MANY_ATTACHMENTS'
              : 'INVALID_ATTACHMENT';
        throw new IntakeError(mappedCode, 400, err.message, {
          photos: err.code.toLowerCase(),
        });
      }
      throw err;
    }
  }

  return { payload, attachments };
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifyRequestOrigin(request)) {
    return noStoreJson({ ok: false, code: 'ORIGIN_FORBIDDEN' }, 403);
  }

  const contentType = (request.headers.get('content-type') ?? '').toLowerCase();

  let body: unknown;
  let parsedMultipartAttachments: ValidatedAttachment[] | undefined;

  try {
    if (contentType.includes('multipart/form-data')) {
      const parsed = await parseMultipartIntake(request);
      body = parsed.payload;
      parsedMultipartAttachments = parsed.attachments;
    } else {
      let rawText: string;
      try {
        rawText = await request.text();
      } catch {
        return noStoreJson({ ok: false, code: 'INVALID_BODY' }, 400);
      }

      const byteLength = Buffer.byteLength(rawText, 'utf8');
      if (byteLength > MAX_JSON_WITH_ATTACHMENTS_BYTES) {
        return noStoreJson({ ok: false, code: 'PAYLOAD_TOO_LARGE' }, 413);
      }

      try {
        body = JSON.parse(rawText);
      } catch {
        return noStoreJson({ ok: false, code: 'INVALID_JSON' }, 400);
      }

      const hasJsonAttachments =
        Boolean(body) &&
        typeof body === 'object' &&
        Array.isArray((body as { attachments?: unknown }).attachments) &&
        ((body as { attachments?: unknown[] }).attachments?.length ?? 0) > 0;

      if (!hasJsonAttachments && byteLength > MAX_TEXT_ONLY_JSON_BYTES) {
        return noStoreJson({ ok: false, code: 'PAYLOAD_TOO_LARGE' }, 413);
      }
    }

    const clinicConfig = await getResolvedClinicConfig();
    if (!clinicConfig.features.enablePhotoIntake) {
      if (parsedMultipartAttachments && parsedMultipartAttachments.length > 0) {
        parsedMultipartAttachments = [];
      }
      if (body && typeof body === 'object' && 'attachments' in body) {
        body = { ...(body as Record<string, unknown>), attachments: [] };
      }
    }

    const result = await submitPreVisitIntake(
      body,
      { clientIp: extractClientIp(request) },
      {
        config: clinicConfig,
        ...(parsedMultipartAttachments !== undefined
          ? { attachments: parsedMultipartAttachments }
          : {}),
      }
    );

    // Non-blocking background AI clinician brief generation:
    // Patient receives HTTP 201 immediately and NEVER sees AI output.
    after(async () => {
      await processIntakeAssessmentAsync(
        result.asyncJob.intakeSubmissionId,
        result.asyncJob.snapshot,
        result.asyncJob.knownPii
      );
    });

    return noStoreJson({ ok: true, data: result.publicResponse }, 201);
  } catch (error) {
    if (error instanceof IntakeError) {
      const headers: Record<string, string> = {};
      if (error.retryAfterSeconds) {
        headers['Retry-After'] = String(error.retryAfterSeconds);
      }
      return noStoreJson(
        {
          ok: false,
          code: error.code,
          fieldErrors: error.fieldErrors,
        },
        error.statusCode,
        headers
      );
    }

    console.error('Unhandled error in POST /api/intake:', error);
    return noStoreJson({ ok: false, code: 'INTERNAL_ERROR' }, 500);
  }
}
