'use client';

import { useRef, useState } from 'react';
import { Camera, FileText, ImagePlus, Ruler, Sun, X, ZapOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  CLIENT_MAX_PHOTOS,
  prepareClinicalPhoto,
  type ProcessedClinicalPhoto,
} from '@/lib/media/client-compress';
import { cn } from '@/lib/utils';

interface ClinicalPhotoUploaderProps {
  photos: ProcessedClinicalPhoto[];
  onChange: (next: ProcessedClinicalPhoto[]) => void;
  required?: boolean;
  error?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function ClinicalPhotoUploader({
  photos,
  onChange,
  required = false,
  error,
}: ClinicalPhotoUploaderProps) {
  const tIntake = useTranslations('intake');
  const tErrors = useTranslations('errors');

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const remaining = CLIENT_MAX_PHOTOS - photos.length;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);

    const incoming = Array.from(fileList);
    if (photos.length + incoming.length > CLIENT_MAX_PHOTOS) {
      setLocalError(tErrors('photoLimit'));
    }

    const allowedBatch = incoming.slice(0, Math.max(0, remaining));
    if (allowedBatch.length === 0) return;

    setProcessing(true);
    const nextPhotos = [...photos];
    let firstError: string | null = null;

    try {
      for (const file of allowedBatch) {
        const defaultAngle = nextPhotos.length === 0 ? 'overview' : 'closeup';
        const result = await prepareClinicalPhoto(file, defaultAngle);
        if (!result.ok) {
          if (!firstError) {
            firstError =
              result.code === 'TOO_LARGE' ? tErrors('photoTooLarge') : tErrors('photoInvalidType');
          }
          continue;
        }
        nextPhotos.push(result.photo);
      }

      if (firstError) {
        setLocalError(firstError);
      }
      onChange(nextPhotos);
    } finally {
      setProcessing(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemove = (id: string) => {
    const target = photos.find((p) => p.id === id);
    if (target?.previewUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(photos.filter((p) => p.id !== id));
    setLocalError(null);
  };

  const handleToggleAngle = (id: string) => {
    onChange(
      photos.map((p) =>
        p.id === id ? { ...p, angleLabel: p.angleLabel === 'overview' ? 'closeup' : 'overview' } : p
      )
    );
  };

  const displayError = localError || error;

  return (
    <div className="space-y-4 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-ink">{tIntake('photosTitle')}</p>
          <p className="text-xs text-ink-secondary">
            {required ? tIntake('photosQuickHint') : tIntake('photosOptionalHint')}
          </p>
        </div>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {photos.length} / {CLIENT_MAX_PHOTOS} · {tIntake('photosLimitLabel')}
        </span>
      </div>

      {/* 3 Calm Clinical Shooting Tips */}
      <div className="grid grid-cols-3 gap-2">
        <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2.5 py-2 text-xs text-ink-secondary">
          <Sun className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="leading-tight">{tIntake('photosTipLight')}</span>
        </div>
        <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2.5 py-2 text-xs text-ink-secondary">
          <Ruler className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="leading-tight">{tIntake('photosTipDistance')}</span>
        </div>
        <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2.5 py-2 text-xs text-ink-secondary">
          <ZapOff className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="leading-tight">{tIntake('photosTipNoFlash')}</span>
        </div>
      </div>

      {/* Hidden inputs: rear camera capture + standard gallery picker */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        data-testid="photo-camera-input"
        aria-label={tIntake('photosTakeButton')}
        className="sr-only"
        disabled={remaining <= 0 || processing}
        onChange={(e) => void handleFiles(e.target.files)}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        multiple
        data-testid="photo-upload-input"
        aria-label={tIntake('photosUploadButton')}
        className="sr-only"
        disabled={remaining <= 0 || processing}
        onChange={(e) => void handleFiles(e.target.files)}
      />

      {remaining > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={processing}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] border border-primary bg-primary-subtle px-4 text-sm font-medium text-primary transition-colors hover:bg-primary-border/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{processing ? tIntake('photosProcessing') : tIntake('photosTakeButton')}</span>
          </button>

          <button
            type="button"
            disabled={processing}
            onClick={() => galleryInputRef.current?.click()}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-4 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{tIntake('photosUploadButton')}</span>
          </button>
        </div>
      )}

      {/* Thumbnail Strip */}
      {photos.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="photo-thumbnails">
          {photos.map((photo, idx) => {
            const isPdf = photo.kind === 'pdf' || photo.mimeType === 'application/pdf';
            if (isPdf) {
              return (
                <div
                  key={photo.id}
                  data-testid={`pdf-attachment-card-${idx}`}
                  className="flex flex-col justify-between overflow-hidden rounded-[var(--radius-md)] border border-hairline bg-canvas"
                >
                  <div className="flex flex-1 flex-col items-start justify-center gap-2 bg-surface-subtle/50 p-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-primary-border bg-primary-subtle text-primary">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="w-full space-y-0.5">
                      <p className="truncate text-xs font-medium text-ink" title={photo.fileName}>
                        {photo.fileName}
                      </p>
                      <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                        PDF · {formatFileSize(photo.byteSize)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1 border-t border-hairline bg-canvas px-2 py-1.5">
                    <span className="truncate rounded-[var(--radius-sm)] bg-primary-subtle px-1.5 py-0.5 text-[11px] font-medium text-primary">
                      {tIntake('photosDocumentBadge')}
                    </span>
                    <button
                      type="button"
                      aria-label={tIntake('photosRemove')}
                      onClick={() => handleRemove(photo.id)}
                      className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger-fg"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={photo.id}
                className="group relative overflow-hidden rounded-[var(--radius-md)] border border-hairline bg-canvas"
              >
                <div className="aspect-square w-full overflow-hidden bg-surface-backdrop">
                  {photo.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo.previewUrl}
                      alt={`${tIntake('photosTitle')} ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
                      {idx + 1}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-hairline bg-canvas px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleAngle(photo.id)}
                    className={cn(
                      'cursor-pointer rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[11px] font-medium transition-colors',
                      photo.angleLabel === 'closeup'
                        ? 'bg-primary-subtle text-primary'
                        : 'bg-surface-muted text-ink-secondary hover:text-ink'
                    )}
                  >
                    {photo.angleLabel === 'closeup'
                      ? tIntake('photosAngleCloseup')
                      : tIntake('photosAngleOverview')}
                  </button>

                  <button
                    type="button"
                    aria-label={tIntake('photosRemove')}
                    onClick={() => handleRemove(photo.id)}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger-fg"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {displayError && (
        <p role="alert" className="text-xs font-medium text-danger-fg">
          {displayError}
        </p>
      )}
    </div>
  );
}
