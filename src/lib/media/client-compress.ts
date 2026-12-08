'use client';

export const CLIENT_MAX_PHOTOS = 3;
export const CLIENT_MAX_BYTES = 3 * 1024 * 1024;
export const CLIENT_MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_LONGEST_SIDE_PX = 1400;
const JPEG_QUALITY = 0.84;

const ALLOWED_DIRECT_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export type ClientPhotoErrorCode = 'INVALID_TYPE' | 'TOO_LARGE' | 'PROCESSING_FAILED';

export interface ProcessedClinicalPhoto {
  id: string;
  file: File;
  previewUrl: string;
  mimeType: string;
  byteSize: number;
  angleLabel: 'overview' | 'closeup' | 'document';
  kind: 'image' | 'pdf';
  fileName: string;
}

function loadImageElement(blobUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = blobUrl;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Compresses large camera photographs cleanly onto an HTML Canvas (max 1400px longest side,
 * JPEG 0.84), which also strips embedded camera metadata automatically without exposing
 * any technical details to the patient.
 */
export async function prepareClinicalPhoto(
  inputFile: File,
  defaultAngle: 'overview' | 'closeup'
): Promise<
  { ok: true; photo: ProcessedClinicalPhoto } | { ok: false; code: ClientPhotoErrorCode }
> {
  const normalizedType = inputFile.type.toLowerCase();
  const isPdf =
    normalizedType === 'application/pdf' ||
    (normalizedType === '' && inputFile.name.toLowerCase().endsWith('.pdf'));

  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Skip canvas compression for medical PDF reports (lab results, ultrasound/biopsy reports)
  if (isPdf) {
    if (inputFile.size === 0) {
      return { ok: false, code: 'PROCESSING_FAILED' };
    }
    if (inputFile.size > CLIENT_MAX_PDF_BYTES) {
      return { ok: false, code: 'TOO_LARGE' };
    }
    const pdfFile =
      inputFile.type === 'application/pdf'
        ? inputFile
        : new File([inputFile], inputFile.name || 'sened.pdf', {
            type: 'application/pdf',
            lastModified: inputFile.lastModified || Date.now(),
          });
    return {
      ok: true,
      photo: {
        id,
        file: pdfFile,
        previewUrl: '',
        mimeType: 'application/pdf',
        byteSize: pdfFile.size,
        angleLabel: 'document',
        kind: 'pdf',
        fileName: pdfFile.name || 'sened.pdf',
      },
    };
  }

  if (!normalizedType.startsWith('image/') || normalizedType === 'image/svg+xml') {
    return { ok: false, code: 'INVALID_TYPE' };
  }

  let outputFile = inputFile;

  // Re-encode via Canvas in real browser environments to cap dimensions and strip camera metadata
  if (typeof document !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const tempUrl = URL.createObjectURL(inputFile);
    try {
      const img = await loadImageElement(tempUrl);
      const srcWidth = img.naturalWidth || img.width;
      const srcHeight = img.naturalHeight || img.height;

      if (srcWidth > 0 && srcHeight > 0) {
        const longest = Math.max(srcWidth, srcHeight);
        const scale = longest > MAX_LONGEST_SIDE_PX ? MAX_LONGEST_SIDE_PX / longest : 1;
        const targetWidth = Math.max(1, Math.round(srcWidth * scale));
        const targetHeight = Math.max(1, Math.round(srcHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          const jpegBlob = await canvasToJpegBlob(canvas, JPEG_QUALITY);
          if (jpegBlob && jpegBlob.size > 0) {
            const safeBaseName = inputFile.name.replace(/\.[^.]+$/, '') || 'photo';
            outputFile = new File([jpegBlob], `${safeBaseName}.jpg`, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });
          }
        }
      }
    } catch {
      // Fallback to original file when canvas decoding is unsupported (e.g., jsdom tests)
      if (!ALLOWED_DIRECT_MIMES.has(normalizedType)) {
        return { ok: false, code: 'INVALID_TYPE' };
      }
    } finally {
      URL.revokeObjectURL(tempUrl);
    }
  }

  if (!ALLOWED_DIRECT_MIMES.has(outputFile.type.toLowerCase())) {
    return { ok: false, code: 'INVALID_TYPE' };
  }

  if (outputFile.size === 0) {
    return { ok: false, code: 'PROCESSING_FAILED' };
  }

  if (outputFile.size > CLIENT_MAX_BYTES) {
    return { ok: false, code: 'TOO_LARGE' };
  }

  const previewUrl =
    typeof URL.createObjectURL === 'function' ? URL.createObjectURL(outputFile) : '';

  return {
    ok: true,
    photo: {
      id,
      file: outputFile,
      previewUrl,
      mimeType: outputFile.type,
      byteSize: outputFile.size,
      angleLabel: defaultAngle,
      kind: 'image',
      fileName: outputFile.name || 'photo.jpg',
    },
  };
}
