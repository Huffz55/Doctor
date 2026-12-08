import {
  buildFieldAad,
  decryptField,
  encryptField,
  type EncryptionKeyRing,
} from '@/lib/crypto/aes-gcm';

export const ALLOWED_ATTACHMENT_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedAttachmentMime = (typeof ALLOWED_ATTACHMENT_MIMES)[number];

export const ATTACHMENT_ANGLE_LABELS = ['overview', 'closeup'] as const;
export type AttachmentAngleLabel = (typeof ATTACHMENT_ANGLE_LABELS)[number];

export const MAX_ATTACHMENTS_PER_INTAKE = 3;
export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024; // 3 MB

export type AttachmentValidationCode =
  | 'TOO_MANY_ATTACHMENTS'
  | 'ATTACHMENT_EMPTY'
  | 'ATTACHMENT_TOO_LARGE'
  | 'UNSUPPORTED_IMAGE_TYPE'
  | 'INVALID_BASE64';

export class AttachmentValidationError extends Error {
  constructor(
    public readonly code: AttachmentValidationCode,
    message: string
  ) {
    super(message);
    this.name = 'AttachmentValidationError';
  }
}

export interface ValidatedAttachment {
  buffer: Buffer;
  mimeType: AllowedAttachmentMime;
  byteSize: number;
  angleLabel: AttachmentAngleLabel;
}

/**
 * Verifies real image binary magic bytes instead of trusting client MIME or extension.
 * Supports strictly JPEG, PNG, and WebP.
 */
export function detectImageMimeFromMagicBytes(buf: Buffer): AllowedAttachmentMime | null {
  if (buf.length < 12) {
    // Minimal valid JPEG/PNG/WebP headers are at least 12 bytes for reliable verification
    // Allow 8-byte PNG signature check as well
    if (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return 'image/png';
    }
    return null;
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" <4 bytes> "WEBP"
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function normalizeAngleLabel(raw?: string | null): AttachmentAngleLabel {
  return raw === 'closeup' ? 'closeup' : 'overview';
}

export function validateAttachmentBuffer(
  buffer: Buffer,
  opts?: { declaredMime?: string | null; angleLabel?: string | null }
): ValidatedAttachment {
  if (buffer.byteLength === 0) {
    throw new AttachmentValidationError('ATTACHMENT_EMPTY', 'Attachment payload is empty');
  }

  if (buffer.byteLength > MAX_ATTACHMENT_BYTES) {
    throw new AttachmentValidationError(
      'ATTACHMENT_TOO_LARGE',
      `Attachment exceeds ${MAX_ATTACHMENT_BYTES} byte limit`
    );
  }

  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime) {
    throw new AttachmentValidationError(
      'UNSUPPORTED_IMAGE_TYPE',
      'File magic bytes do not match an allowed JPEG, PNG, or WebP image'
    );
  }

  const declared = opts?.declaredMime?.trim().toLowerCase();
  if (declared && declared !== 'application/octet-stream') {
    const normalizedDeclared = declared === 'image/jpg' ? 'image/jpeg' : declared;
    if (
      !ALLOWED_ATTACHMENT_MIMES.includes(normalizedDeclared as AllowedAttachmentMime) ||
      normalizedDeclared !== detectedMime
    ) {
      throw new AttachmentValidationError(
        'UNSUPPORTED_IMAGE_TYPE',
        'Declared media type does not match verified image signature'
      );
    }
  }

  return {
    buffer,
    mimeType: detectedMime,
    byteSize: buffer.byteLength,
    angleLabel: normalizeAngleLabel(opts?.angleLabel),
  };
}

export function decodeAndValidateBase64Attachment(input: {
  dataBase64: string;
  mimeType?: string | null;
  angleLabel?: string | null;
}): ValidatedAttachment {
  let raw = input.dataBase64.trim();
  const dataUrlPrefix = /^data:([^;]+);base64,/i.exec(raw);
  let declaredMime = input.mimeType ?? null;
  if (dataUrlPrefix) {
    declaredMime = declaredMime ?? dataUrlPrefix[1] ?? null;
    raw = raw.slice(dataUrlPrefix[0].length);
  }

  // Fast upper-bound length check before Buffer.from allocation
  const maxEncodedChars = Math.ceil((MAX_ATTACHMENT_BYTES * 4) / 3) + 16;
  if (raw.length === 0) {
    throw new AttachmentValidationError('ATTACHMENT_EMPTY', 'Empty image payload');
  }
  if (raw.length > maxEncodedChars) {
    throw new AttachmentValidationError('ATTACHMENT_TOO_LARGE', 'Image exceeds maximum size');
  }

  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(raw)) {
    throw new AttachmentValidationError('INVALID_BASE64', 'Invalid encoded image payload');
  }

  const buffer = Buffer.from(raw, 'base64');
  return validateAttachmentBuffer(buffer, {
    declaredMime,
    angleLabel: input.angleLabel,
  });
}

export function encryptAttachmentPayload(
  buffer: Buffer,
  attachmentId: string,
  keyRing?: EncryptionKeyRing
): string {
  const aad = buildFieldAad('intake_attachments', attachmentId, 'payload_enc');
  return encryptField(buffer.toString('base64'), aad, keyRing);
}

export function decryptAttachmentPayload(
  envelope: string,
  attachmentId: string,
  keyRing?: EncryptionKeyRing
): Buffer {
  const aad = buildFieldAad('intake_attachments', attachmentId, 'payload_enc');
  const base64 = decryptField(envelope, aad, keyRing);
  return Buffer.from(base64, 'base64');
}
