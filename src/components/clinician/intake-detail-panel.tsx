'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Download,
  Eye,
  FileText,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { BodyMapPicker, resolveBodyRegionLabel } from '@/components/forms/body-map-picker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type { InspectedAiAssessment, InspectedIntake } from '../../../scripts/lib/clinic-ops';
import { ClinicalImageLightbox } from './clinical-image-lightbox';

interface IntakeDetailPanelProps {
  intake: InspectedIntake;
  schema: IntakeSchemaDefinition;
  clinicianDisclaimer: string;
  onAssessmentUpdated: (intakeId: string, nextAssessment: InspectedAiAssessment) => void;
}

const LIKELIHOOD_LABELS: Record<string, string> = {
  primary_consideration: 'Əsas ehtimal',
  secondary_consideration: 'İkinci dərəcəli',
  rule_out: 'İnkar edilməli',
};

const URGENCY_LABELS: Record<string, string> = {
  urgent_same_day: 'Eyni gün təcili',
  priority_review: 'Prioritet baxış',
  monitor: 'İzləmə',
};

const AI_STATUS_BADGES: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' | 'primary' }
> = {
  completed: { label: 'Hazırdır', variant: 'success' },
  queued: { label: 'Növbədə', variant: 'neutral' },
  processing: { label: 'İşlənir', variant: 'primary' },
  failed: { label: 'Xəta', variant: 'danger' },
  skipped: { label: 'Keçilib', variant: 'warning' },
};

function formatAnswerValue(
  field: IntakeSchemaDefinition['steps'][number]['fields'][number],
  rawValue: unknown
): string {
  if (
    rawValue === undefined ||
    rawValue === null ||
    rawValue === '' ||
    rawValue === 'unspecified' ||
    rawValue === 'quick_photo_submission'
  ) {
    return '—';
  }
  const optionLabelByValue = new Map((field.options ?? []).map((opt) => [opt.value, opt.label.az]));

  if (Array.isArray(rawValue)) {
    if (rawValue.length === 0) return 'Qeyd edilməyib';
    if (field.name === 'affectedAreas') {
      return rawValue.map((item) => resolveBodyRegionLabel(String(item), 'az')).join(', ');
    }
    return rawValue.map((item) => optionLabelByValue.get(String(item)) ?? String(item)).join(', ');
  }

  if (field.type === 'scale') {
    return `${String(rawValue)} / 10`;
  }

  const str = String(rawValue);
  return optionLabelByValue.get(str) ?? str;
}

function formatAttachmentSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function IntakeDetailPanel({
  intake,
  schema,
  clinicianDisclaimer,
  onAssessmentUpdated,
}: IntakeDetailPanelProps) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const handleRetryAi = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      const res = await fetch(`/api/clinician/intakes/${intake.id}/retry-ai`, {
        method: 'POST',
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: InspectedAiAssessment;
      };
      if (!res.ok || !json.ok || !json.data) {
        setRetryError(json.message ?? 'AI analizi yenilənə bilmədi.');
        return;
      }
      onAssessmentUpdated(intake.id, json.data);
    } catch {
      setRetryError('Şəbəkə xətası baş verdi.');
    } finally {
      setRetrying(false);
    }
  };

  const assessment = intake.aiAssessment;
  const statusMeta = assessment
    ? (AI_STATUS_BADGES[assessment.status] ?? {
        label: assessment.status,
        variant: 'neutral' as const,
      })
    : { label: 'Yoxdur', variant: 'neutral' as const };

  const answersRecord = intake.answers as unknown as Record<string, unknown>;
  const isQuickPhoto = intake.answers.intakeMode === 'quick_photo';
  const attachments = intake.attachments ?? [];
  const imageAttachments = attachments.filter((att) => att.mimeType !== 'application/pdf');
  const documentAttachments = attachments.filter((att) => att.mimeType === 'application/pdf');
  const affectedAreas = Array.isArray(intake.answers.affectedAreas)
    ? intake.answers.affectedAreas
    : [];

  return (
    <div className="grid grid-cols-1 gap-6 border-t border-hairline bg-surface-subtle/60 p-5 lg:grid-cols-12">
      {/* Left: Patient Photos + Body Map + Decrypted Intake Answers */}
      <div className="space-y-5 rounded-[var(--radius-md)] border border-hairline bg-canvas p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h4 className="font-serif text-lg font-medium text-ink">Ön Müayinə Məlumatları</h4>
            <p className="text-xs text-ink-muted">
              İxtisas:{' '}
              <span className="font-medium text-ink-secondary">{intake.specialtySlug}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isQuickPhoto && <Badge variant="primary">Sürətli foto göndərişi</Badge>}
            <Badge variant="neutral">
              {intake.source === 'post_booking' ? 'Qəbula bağlı' : 'Müstəqil'}
            </Badge>
          </div>
        </div>

        {/* Patient Photos Strip */}
        {imageAttachments.length > 0 && (
          <div className="space-y-2.5" data-testid="clinician-photos-section">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <Camera className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Pasiyent fotoları</span>
              </p>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {imageAttachments.length} foto
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {imageAttachments.map((att, idx) => (
                <button
                  key={att.id}
                  type="button"
                  data-testid={`clinician-photo-thumb-${idx}`}
                  onClick={() => setLightboxIndex(idx)}
                  className="group relative overflow-hidden rounded-[var(--radius-md)] border border-hairline bg-surface-backdrop text-left transition-all hover:border-primary"
                >
                  <div className="aspect-square w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/clinician/attachments/${att.id}`}
                      alt={`Pasiyent fotosu ${idx + 1}`}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  </div>
                  <span className="block border-t border-hairline bg-canvas px-2 py-1 text-[11px] font-medium text-ink-secondary">
                    {att.angleLabel === 'closeup' ? 'Yaxın' : 'Ümumi'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Patient Medical PDF Documents */}
        {documentAttachments.length > 0 && (
          <div className="space-y-2.5" data-testid="clinician-documents-section">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Analiz və hesabat sənədləri</span>
              </p>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {documentAttachments.length} PDF
              </span>
            </div>

            <div className="space-y-2">
              {documentAttachments.map((doc, idx) => (
                <a
                  key={doc.id}
                  href={`/api/clinician/attachments/${doc.id}`}
                  download="pasiyent-senedi.pdf"
                  data-testid={`clinician-pdf-download-${idx}`}
                  className="flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/60 px-3.5 py-2.5 transition-colors hover:border-primary hover:bg-primary-subtle/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-primary-border bg-primary-subtle text-primary">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        Analiz və ya hesabat · {idx + 1}
                      </p>
                      <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                        PDF · {formatAttachmentSize(doc.byteSize)}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border border-primary/35 bg-canvas px-2.5 py-1 text-xs font-medium text-primary">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Yüklə</span>
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Read-only 2D Body Map Mini Preview when regions are marked */}
        {affectedAreas.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {affectedAreas.map((region) => (
                <Badge key={region} variant="primary">
                  {resolveBodyRegionLabel(region, 'az')}
                </Badge>
              ))}
            </div>
            <BodyMapPicker
              selected={affectedAreas}
              locale="az"
              readOnly
              compact
              frontLabel="Ön"
              backLabel="Arxa"
            />
          </div>
        )}

        {/* Decrypted Answers List */}
        <dl className="space-y-3 text-sm">
          {schema.steps.flatMap((step) =>
            step.fields.map((field) => {
              if (
                isQuickPhoto &&
                field.name !== 'clinicalNotes' &&
                field.name !== 'affectedAreas'
              ) {
                return null;
              }
              if (field.name === 'affectedAreas' && affectedAreas.length > 0) {
                return null;
              }
              const value = answersRecord[field.name];
              const formatted = formatAnswerValue(field, value);
              if (formatted === '—' || formatted === 'Qeyd edilməyib') {
                return null;
              }
              return (
                <div
                  key={field.name}
                  className="space-y-0.5 border-b border-hairline/60 pb-2 last:border-b-0 last:pb-0"
                >
                  <dt className="text-xs font-medium text-ink-muted">{field.label.az}</dt>
                  <dd className="text-sm text-ink">{formatted}</dd>
                </div>
              );
            })
          )}
        </dl>
      </div>

      {/* Right: AI Clinical Brief Card */}
      <div className="space-y-4 rounded-[var(--radius-md)] border border-hairline bg-canvas p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-serif text-lg font-medium text-ink">AI Klinik Xülasə</h4>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              {assessment?.status === 'completed' && (
                <Badge variant="neutral">AI köməkçi xülasəsi</Badge>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleRetryAi}
            disabled={retrying}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{retrying ? 'Yenilənir...' : 'AI analizini yenilə'}</span>
          </Button>
        </div>

        {retryError && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3 py-2 text-xs font-medium text-danger-fg"
          >
            {retryError}
          </div>
        )}

        {assessment?.brief ? (
          <div className="space-y-4 text-sm">
            {/* Summary */}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Klinik xülasə
              </p>
              <p className="leading-relaxed text-ink">{assessment.brief.clinicalSummary}</p>
            </div>

            {/* Visual Findings / ABCDE / Image Quality when photos analyzed */}
            {(assessment.brief.visualFindings ||
              assessment.brief.abcdeAssessment ||
              assessment.brief.imageQualityNote) && (
              <div
                data-testid="ai-visual-findings-card"
                className="space-y-3 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/50 p-3.5"
              >
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Vizual qiymətləndirmə</span>
                </p>

                {assessment.brief.visualFindings && (
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-ink">Vizual müşahidələr</p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {assessment.brief.visualFindings}
                    </p>
                  </div>
                )}

                {assessment.brief.abcdeAssessment && (
                  <div className="space-y-0.5 border-t border-primary-border/60 pt-2">
                    <p className="text-xs font-semibold text-ink">ABCDE ilkin qiymətləndirmə</p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {assessment.brief.abcdeAssessment}
                    </p>
                  </div>
                )}

                {assessment.brief.imageQualityNote && (
                  <div className="space-y-0.5 border-t border-primary-border/60 pt-2">
                    <p className="text-xs font-semibold text-ink">Görüntü keyfiyyəti qeydi</p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {assessment.brief.imageQualityNote}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Document Findings when PDF lab/medical reports analyzed */}
            {assessment.brief.documentFindings && (
              <div
                data-testid="ai-document-findings-card"
                className="space-y-1.5 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/40 p-3.5"
              >
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Analiz və hesabat xülasəsi</span>
                </p>
                <p className="text-xs leading-relaxed text-ink">
                  {assessment.brief.documentFindings}
                </p>
              </div>
            )}

            {/* Red Flags */}
            {assessment.brief.redFlags.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-danger-fg">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>Diqqət tələb edən əlamətlər · {assessment.brief.redFlags.length}</span>
                </p>
                <ul className="space-y-2">
                  {assessment.brief.redFlags.map((flag, idx) => {
                    const isUrgent = flag.urgency === 'urgent_same_day';
                    return (
                      <li
                        key={idx}
                        className={
                          isUrgent
                            ? 'rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg p-3 text-danger-fg'
                            : 'rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg p-3 text-warning-fg'
                        }
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold">{flag.finding}</span>
                          <Badge variant={isUrgent ? 'danger' : 'warning'}>
                            {URGENCY_LABELS[flag.urgency] ?? flag.urgency}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed opacity-90">{flag.reason}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Differential Considerations */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Diferensial mülahizələr
              </p>
              <ul className="space-y-2">
                {assessment.brief.differentialConsiderations.map((diff, idx) => (
                  <li
                    key={idx}
                    className="rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/40 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-ink">{diff.condition}</span>
                      <Badge
                        variant={
                          diff.likelihoodBand === 'primary_consideration' ? 'primary' : 'neutral'
                        }
                      >
                        {LIKELIHOOD_LABELS[diff.likelihoodBand] ?? diff.likelihoodBand}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {diff.rationale}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            {/* Suggested Follow-up Questions */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Tövsiyə olunan həkim sualları
              </p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-secondary">
                {assessment.brief.suggestedFollowUpQuestions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </div>

            {/* Mandatory Azerbaijani Non-Diagnostic Notice */}
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg p-3 text-xs text-warning-fg">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">
                {assessment.brief.mandatoryDisclaimer || clinicianDisclaimer}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink-secondary">
              {assessment?.status === 'skipped'
                ? 'Avtomatik klinik xülasə hazırda aktiv deyil. Aktiv edildikdən sonra "AI analizini yenilə" düyməsi ilə işə sala bilərsiniz.'
                : assessment?.status === 'failed'
                  ? 'AI xülasəsi hazırda yaradıla bilmədi. Zəhmət olmasa bir qədər sonra yenidən cəhd edin.'
                  : 'AI analiz nəticəsi hələ hazır deyil.'}
            </p>
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg p-3 text-xs text-warning-fg">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">{clinicianDisclaimer}</p>
            </div>
          </div>
        )}
      </div>

      {/* Clinical Image Lightbox */}
      {lightboxIndex !== null && imageAttachments.length > 0 && (
        <ClinicalImageLightbox
          attachments={imageAttachments}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}
