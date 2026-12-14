'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckSquare,
  ClipboardPlus,
  Download,
  Eye,
  FileText,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Square,
} from 'lucide-react';
import { BodyMapPicker, resolveBodyRegionLabel } from '@/components/forms/body-map-picker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  resolveAbcdeMatrix,
  resolveIntakeEnumLabelAz,
  resolveLabMetrics,
  resolveSpecialtyLabelAz,
} from '@/lib/clinical/intake-labels';
import { cn } from '@/lib/utils';
import type { AbcdeCriterion, LabMetric } from '@/modules/ai-assist';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type { InspectedAiAssessment, InspectedIntake } from '../../../scripts/lib/clinic-ops';
import { ClinicalImageLightbox } from './clinical-image-lightbox';
import { ClinicalPhotoInspector } from './clinical-photo-inspector';

interface IntakeDetailPanelProps {
  intake: InspectedIntake;
  schema: IntakeSchemaDefinition;
  clinicianDisclaimer: string;
  onAssessmentUpdated: (intakeId: string, nextAssessment: InspectedAiAssessment) => void;
  onAppendToClinicianNote?: (snippet: string) => void;
}

const LIKELIHOOD_META: Record<
  string,
  { label: string; variant: 'primary' | 'warning' | 'neutral'; weightPct: number; barClass: string }
> = {
  primary_consideration: {
    label: 'Əsas ehtimal',
    variant: 'primary',
    weightPct: 84,
    barClass: 'bg-primary',
  },
  secondary_consideration: {
    label: 'İkinci dərəcəli',
    variant: 'warning',
    weightPct: 52,
    barClass: 'bg-accent-warm',
  },
  rule_out: {
    label: 'İnkar edilməli',
    variant: 'neutral',
    weightPct: 26,
    barClass: 'bg-ink-muted/60',
  },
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

const LAB_STATUS_META: Record<
  LabMetric['status'],
  { label: string; badgeVariant: 'danger' | 'success' | 'warning'; fillClass: string }
> = {
  low: { label: 'Aşağı', badgeVariant: 'warning', fillClass: 'bg-warning-fg' },
  normal: { label: 'Normal', badgeVariant: 'success', fillClass: 'bg-success-fg' },
  high: { label: 'Yüksək', badgeVariant: 'danger', fillClass: 'bg-danger-fg' },
};

const ABCDE_STATUS_META: Record<
  AbcdeCriterion['status'],
  { label: string; dotClass: string; tileClass: string }
> = {
  clear: {
    label: 'Sakit',
    dotClass: 'bg-success-fg',
    tileClass: 'border-hairline bg-surface-elevated',
  },
  watch: {
    label: 'İzləmə',
    dotClass: 'bg-accent-warm',
    tileClass: 'border-accent-warm-border bg-accent-warm-subtle/60',
  },
  elevated: {
    label: 'Diqqət',
    dotClass: 'bg-danger-fg',
    tileClass: 'border-danger-fg/30 bg-danger-bg/60',
  },
  unassessed: {
    label: 'Əyani baxış',
    dotClass: 'bg-ink-muted',
    tileClass: 'border-hairline bg-surface-muted/70',
  },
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
    const resolved = rawValue
      .map((item) => resolveIntakeEnumLabelAz(String(item), optionLabelByValue))
      .filter((label) => label !== 'Qeyd edilməyib' && label !== '—');
    return resolved.length > 0 ? resolved.join(', ') : 'Qeyd edilməyib';
  }

  if (field.type === 'scale') {
    return `${String(rawValue)} / 10`;
  }

  return resolveIntakeEnumLabelAz(String(rawValue), optionLabelByValue);
}

function formatAttachmentSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function computeLabBarGeometry(metric: LabMetric): {
  valuePct: number;
  refStartPct: number;
  refWidthPct: number;
} {
  const minRef = typeof metric.refMin === 'number' ? metric.refMin : 0;
  const maxRef =
    typeof metric.refMax === 'number'
      ? metric.refMax
      : Math.max(minRef * 2.4, metric.value * 1.5, 100);
  const scaleMax = Math.max(maxRef * 1.25, metric.value * 1.15, 1);
  const valuePct = Math.max(4, Math.min(98, Math.round((metric.value / scaleMax) * 100)));
  const refStartPct = Math.max(0, Math.min(92, Math.round((minRef / scaleMax) * 100)));
  const refEndPct = Math.max(refStartPct + 8, Math.min(100, Math.round((maxRef / scaleMax) * 100)));
  return {
    valuePct,
    refStartPct,
    refWidthPct: Math.max(8, refEndPct - refStartPct),
  };
}

export function IntakeDetailPanel({
  intake,
  schema,
  clinicianDisclaimer,
  onAssessmentUpdated,
  onAppendToClinicianNote,
}: IntakeDetailPanelProps) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [checkedQuestions, setCheckedQuestions] = useState<Record<number, boolean>>({});
  const [copiedToNoteState, setCopiedToNoteState] = useState<'idle' | 'questions' | 'summary'>(
    'idle'
  );
  const [selectedAbcdeLetter, setSelectedAbcdeLetter] = useState<AbcdeCriterion['letter'] | null>(
    null
  );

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
  const brief = assessment?.brief ?? null;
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

  const labMetrics = useMemo(() => (brief ? resolveLabMetrics(brief) : []), [brief]);
  const abcdeTiles = useMemo(() => (brief ? resolveAbcdeMatrix(brief) : []), [brief]);

  const activeAbcdeCriterion = useMemo(() => {
    if (abcdeTiles.length === 0) return null;
    if (selectedAbcdeLetter) {
      const explicit = abcdeTiles.find((c) => c.letter === selectedAbcdeLetter);
      if (explicit) return explicit;
    }
    return (
      abcdeTiles.find((c) => c.status === 'elevated') ??
      abcdeTiles.find((c) => c.status === 'watch') ??
      abcdeTiles[0] ??
      null
    );
  }, [abcdeTiles, selectedAbcdeLetter]);

  const hasUrgentRedFlag = Boolean(
    brief?.redFlags.some((flag) => flag.urgency === 'urgent_same_day')
  );
  const hasPriorityRedFlag = Boolean(brief && brief.redFlags.length > 0);
  const specialtyLabel = resolveSpecialtyLabelAz(intake.specialtySlug);

  const toggleQuestionChecked = (idx: number) => {
    setCheckedQuestions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleTransferQuestionsToNote = () => {
    if (!onAppendToClinicianNote || !brief) return;
    const selectedQs = brief.suggestedFollowUpQuestions.filter((_, idx) => checkedQuestions[idx]);
    const lines: string[] = [];
    if (selectedQs.length > 0) {
      lines.push('Müayinə zamanı dəqiqləşdirilən suallar:');
      for (const q of selectedQs) {
        lines.push(`• ${q}`);
      }
    } else {
      lines.push(`AI ilkin xülasə: ${brief.clinicalSummary}`);
      const primaryDiff = brief.differentialConsiderations[0];
      if (primaryDiff) {
        lines.push(`Əsas diferensial istiqamət: ${primaryDiff.condition}`);
      }
    }
    onAppendToClinicianNote(lines.join('\n'));
    setCopiedToNoteState('questions');
    setTimeout(() => setCopiedToNoteState('idle'), 2600);
  };

  const handleTransferSummaryToNote = () => {
    if (!onAppendToClinicianNote || !brief) return;
    const parts = [`AI ilkin qeyd: ${brief.clinicalSummary}`];
    if (labMetrics.length > 0) {
      const abnormal = labMetrics
        .filter((m) => m.status !== 'normal')
        .map((m) => `${m.name}: ${m.value} ${m.unit} (${LAB_STATUS_META[m.status].label})`);
      if (abnormal.length > 0) {
        parts.push(`Laborator diqqət: ${abnormal.join('; ')}`);
      }
    }
    onAppendToClinicianNote(parts.join('\n'));
    setCopiedToNoteState('summary');
    setTimeout(() => setCopiedToNoteState('idle'), 2600);
  };

  const checkedCount = Object.values(checkedQuestions).filter(Boolean).length;

  const formattedFields = useMemo(() => {
    const items: Array<{
      name: string;
      label: string;
      value: string;
      fullWidth: boolean;
      severityScore?: number;
    }> = [];
    for (const step of schema.steps) {
      for (const field of step.fields) {
        if (isQuickPhoto && field.name !== 'clinicalNotes' && field.name !== 'affectedAreas') {
          continue;
        }
        if (field.name === 'affectedAreas' && affectedAreas.length > 0) {
          continue;
        }
        const value = answersRecord[field.name];
        const formatted = formatAnswerValue(field, value);
        if (formatted === '—' || formatted === 'Qeyd edilməyib') {
          continue;
        }
        const isFullWidth =
          field.type === 'textarea' ||
          field.type === 'tags' ||
          field.name === 'chiefComplaintCategory' ||
          field.name === 'warningSigns';
        items.push({
          name: field.name,
          label: field.label.az,
          value: formatted,
          fullWidth: isFullWidth,
          severityScore: field.type === 'scale' && typeof value === 'number' ? value : undefined,
        });
      }
    }
    return items;
  }, [schema.steps, isQuickPhoto, affectedAreas.length, answersRecord]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* LEFT COLUMN: Visual Inspector, Documents, Anatomical Map & Structured Intake */}
      <div className="space-y-4 lg:col-span-5">
        {/* Interactive Clinical Photo Inspector */}
        {imageAttachments.length > 0 && (
          <ClinicalPhotoInspector
            attachments={imageAttachments}
            focusRegions={brief?.visualFocusRegions}
            onOpenLightbox={(idx) => setLightboxIndex(idx)}
          />
        )}

        {/* Intake Metadata + Body Map + Decrypted Answers */}
        <section className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div>
              <h4 className="font-serif text-lg font-medium text-ink">Ön Müayinə Məlumatları</h4>
              <p className="mt-0.5 text-xs text-ink-muted">
                İxtisas: <span className="font-semibold text-ink">{specialtyLabel}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {isQuickPhoto && <Badge variant="primary">Sürətli foto</Badge>}
              <Badge variant="neutral">
                {intake.source === 'post_booking' ? 'Qəbula bağlı' : 'Müstəqil'}
              </Badge>
            </div>
          </div>

          {/* Patient Medical PDF Documents */}
          {documentAttachments.length > 0 && (
            <div className="space-y-2" data-testid="clinician-documents-section">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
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
                    className="flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 py-2 transition-colors hover:border-primary hover:bg-primary-subtle/40"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-primary-border bg-primary-subtle text-primary">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          Analiz hesabatı · #{idx + 1}
                        </p>
                        <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                          PDF · {formatAttachmentSize(doc.byteSize)}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-primary/35 bg-surface-elevated px-2.5 py-1 text-xs font-medium text-primary">
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Yüklə</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Modern Anatomical Body Map Preview */}
          {affectedAreas.length > 0 && (
            <div className="space-y-2">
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

          {/* Scannable Decrypted Intake Answers */}
          {formattedFields.length > 0 && (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {formattedFields.map((item) => (
                <div
                  key={item.name}
                  className={cn(
                    'rounded-[var(--radius-md)] border border-hairline/80 bg-canvas px-3 py-2.5',
                    item.fullWidth && 'sm:col-span-2'
                  )}
                >
                  <dt className="text-[11px] font-medium text-ink-muted">{item.label}</dt>
                  <dd className="mt-1 text-sm leading-snug text-ink">
                    {item.severityScore !== undefined ? (
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                          {item.value}
                        </span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className={cn(
                              'h-full rounded-full',
                              item.severityScore >= 7
                                ? 'bg-danger-fg'
                                : item.severityScore >= 4
                                  ? 'bg-accent-warm'
                                  : 'bg-primary'
                            )}
                            style={{ width: `${Math.min(100, item.severityScore * 10)}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      item.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>

      {/* RIGHT COLUMN: Scannable Executive AI Clinical Brief */}
      <section className="relative flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-4 sm:p-5 lg:col-span-7">
        {/* Scanning Shimmer Strip while regenerating */}
        {retrying && (
          <div
            aria-hidden="true"
            className="clinical-shimmer absolute inset-x-0 top-0 h-1 border-b border-primary-border"
          />
        )}

        {/* Executive Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-serif text-lg font-medium text-ink">AI Klinik Xülasə</h4>
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            {brief && (
              <Badge
                variant={hasUrgentRedFlag ? 'danger' : hasPriorityRedFlag ? 'warning' : 'neutral'}
              >
                {hasUrgentRedFlag
                  ? 'Təcili diqqət'
                  : hasPriorityRedFlag
                    ? 'Prioritet baxış'
                    : 'Standart qiymətləndirmə'}
              </Badge>
            )}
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
            <span>{retrying ? 'Analiz yenilənir...' : 'AI analizini yenilə'}</span>
          </Button>
        </div>

        {retryError && (
          <div
            role="alert"
            className="mt-3 rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3 py-2 text-xs font-medium text-danger-fg"
          >
            {retryError}
          </div>
        )}

        {brief ? (
          <div
            className={cn('mt-4 space-y-5 text-sm', retrying && 'opacity-65 transition-opacity')}
          >
            {/* 1. Executive Clinical Summary */}
            <div className="rounded-[var(--radius-md)] border border-hairline bg-canvas p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Klinik xülasə</span>
                </p>
                {onAppendToClinicianNote && (
                  <button
                    type="button"
                    onClick={handleTransferSummaryToNote}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated px-2 py-1 text-[11px] font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
                  >
                    {copiedToNoteState === 'summary' ? (
                      <>
                        <Check className="h-3 w-3 text-success-fg" aria-hidden="true" />
                        <span className="text-success-fg">Qeydə əlavə edildi</span>
                      </>
                    ) : (
                      <>
                        <ClipboardPlus className="h-3 w-3" aria-hidden="true" />
                        <span>Xülasəni qeydə köçür</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <p className="leading-relaxed text-ink">{brief.clinicalSummary}</p>
            </div>

            {/* 2. Priority Signals / Red Flags */}
            {brief.redFlags.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-danger-fg">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>Diqqət tələb edən əlamətlər ({brief.redFlags.length})</span>
                </p>
                <ul className="space-y-2">
                  {brief.redFlags.map((flag, idx) => {
                    const isUrgent = flag.urgency === 'urgent_same_day';
                    return (
                      <li
                        key={idx}
                        className={cn(
                          'rounded-[var(--radius-md)] border p-3.5',
                          isUrgent
                            ? 'border-danger-fg/30 bg-danger-bg text-danger-fg'
                            : 'border-warning-fg/25 bg-warning-bg text-warning-fg'
                        )}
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

            {/* 3. Visual Lab Biomarker Reference Bars + Lab Report Card */}
            {(labMetrics.length > 0 || brief.documentFindings) && (
              <div
                data-testid="ai-document-findings-card"
                className="space-y-3.5 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/35 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                    <span>Laborator göstəricilər və hesabat xülasəsi</span>
                  </p>
                  {labMetrics.length > 0 && (
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                      {labMetrics.length} biomarker
                    </span>
                  )}
                </div>

                {labMetrics.length > 0 && (
                  <div data-testid="lab-biomarker-bars" className="space-y-3">
                    {labMetrics.map((metric, idx) => {
                      const meta = LAB_STATUS_META[metric.status];
                      const geom = computeLabBarGeometry(metric);
                      return (
                        <div
                          key={`${metric.name}-${idx}`}
                          data-testid={`lab-metric-row-${idx}`}
                          className="rounded-[var(--radius-md)] border border-hairline bg-surface-elevated p-3"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-xs font-semibold text-ink">{metric.name}</span>
                              <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                                {metric.value} {metric.unit}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                                {metric.refLabel}
                              </span>
                              <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                            </div>
                          </div>

                          {/* Reference Range Track */}
                          <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                            {/* Optimal / Reference Band */}
                            <div
                              aria-hidden="true"
                              className="absolute inset-y-0 rounded-full bg-success-bg border border-success-fg/20"
                              style={{
                                left: `${geom.refStartPct}%`,
                                width: `${geom.refWidthPct}%`,
                              }}
                            />
                            {/* Patient Value Fill */}
                            <div
                              className={cn(
                                'clinical-bar-fill relative h-full rounded-full',
                                meta.fillClass
                              )}
                              style={{ width: `${geom.valuePct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {brief.documentFindings && (
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {brief.documentFindings}
                  </p>
                )}
              </div>
            )}

            {/* 4. Visual Assessment + 5-Tile Interactive ABCDE Matrix */}
            {(brief.visualFindings ||
              brief.abcdeAssessment ||
              brief.imageQualityNote ||
              abcdeTiles.length > 0) && (
              <div
                data-testid="ai-visual-findings-card"
                className="space-y-3.5 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/35 p-4"
              >
                <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Vizual qiymətləndirmə</span>
                </p>

                {brief.visualFindings && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-ink">Vizual müşahidələr</p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {brief.visualFindings}
                    </p>
                  </div>
                )}

                {/* 5-Tile ABCDE Visual Matrix */}
                {(abcdeTiles.length > 0 || brief.abcdeAssessment) && (
                  <div className="space-y-2.5 border-t border-primary-border/60 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">ABCDE ilkin qiymətləndirmə</p>
                      <span className="text-[11px] text-ink-muted">Detal üçün meyarı seçin</span>
                    </div>

                    {abcdeTiles.length > 0 && (
                      <div
                        data-testid="abcde-visual-matrix"
                        className="grid grid-cols-5 gap-1.5 sm:gap-2"
                      >
                        {abcdeTiles.map((item) => {
                          const meta = ABCDE_STATUS_META[item.status];
                          const isSelected = activeAbcdeCriterion?.letter === item.letter;
                          return (
                            <button
                              key={item.letter}
                              type="button"
                              data-testid={`abcde-tile-${item.letter}`}
                              aria-pressed={isSelected}
                              onClick={() => setSelectedAbcdeLetter(item.letter)}
                              className={cn(
                                'flex cursor-pointer flex-col items-center rounded-[var(--radius-md)] border px-1.5 py-2 text-center transition-colors',
                                meta.tileClass,
                                isSelected
                                  ? 'border-primary ring-1 ring-primary/30'
                                  : 'hover:border-border-strong'
                              )}
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="font-serif text-base font-semibold text-ink">
                                  {item.letter}
                                </span>
                                <span
                                  className={cn('h-2 w-2 rounded-full', meta.dotClass)}
                                  aria-hidden="true"
                                />
                              </div>
                              <span className="mt-0.5 line-clamp-1 text-[10px] font-medium text-ink-secondary">
                                {item.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeAbcdeCriterion && (
                      <div className="rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated px-3 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink">
                            {activeAbcdeCriterion.letter} · {activeAbcdeCriterion.title}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                ABCDE_STATUS_META[activeAbcdeCriterion.status].dotClass
                              )}
                              aria-hidden="true"
                            />
                            {ABCDE_STATUS_META[activeAbcdeCriterion.status].label}
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed text-ink-secondary">
                          {activeAbcdeCriterion.note}
                        </p>
                      </div>
                    )}

                    {brief.abcdeAssessment && (
                      <p className="text-xs leading-relaxed text-ink-secondary">
                        {brief.abcdeAssessment}
                      </p>
                    )}
                  </div>
                )}

                {brief.imageQualityNote && (
                  <div className="space-y-0.5 border-t border-primary-border/60 pt-2.5">
                    <p className="text-xs font-semibold text-ink">Görüntü keyfiyyəti qeydi</p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {brief.imageQualityNote}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 5. Weighted Differential Considerations */}
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Diferensial mülahizələr</span>
              </p>
              <ul className="space-y-2.5">
                {brief.differentialConsiderations.map((diff, idx) => {
                  const meta = LIKELIHOOD_META[diff.likelihoodBand] ?? {
                    label: diff.likelihoodBand,
                    variant: 'neutral' as const,
                    weightPct: 40,
                    barClass: 'bg-ink-muted',
                  };
                  return (
                    <li
                      key={idx}
                      className="rounded-[var(--radius-md)] border border-hairline bg-canvas p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-ink">{diff.condition}</span>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={cn('clinical-bar-fill h-full rounded-full', meta.barClass)}
                          style={{ width: `${meta.weightPct}%` }}
                        />
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                        {diff.rationale}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* 6. Interactive Pre-Visit Question Checklist */}
            <div className="space-y-2.5 rounded-[var(--radius-md)] border border-hairline bg-canvas p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-ink">Tövsiyə olunan həkim sualları</p>
                  <span className="rounded-[var(--radius-sm)] bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-ink-muted tabular-nums">
                    {checkedCount}/{brief.suggestedFollowUpQuestions.length}
                  </span>
                </div>

                {onAppendToClinicianNote && (
                  <button
                    type="button"
                    data-testid="copy-questions-to-note-btn"
                    onClick={handleTransferQuestionsToNote}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-primary/35 bg-primary-subtle px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-border/50"
                  >
                    {copiedToNoteState === 'questions' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success-fg" aria-hidden="true" />
                        <span className="text-success-fg">Qeydə köçürüldü</span>
                      </>
                    ) : (
                      <>
                        <ClipboardPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Qeydə köçür</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <ul className="space-y-1.5" data-testid="interactive-question-checklist">
                {brief.suggestedFollowUpQuestions.map((question, idx) => {
                  const isChecked = Boolean(checkedQuestions[idx]);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        data-testid={`ai-question-item-${idx}`}
                        onClick={() => toggleQuestionChecked(idx)}
                        className={cn(
                          'flex w-full cursor-pointer items-start gap-2.5 rounded-[var(--radius-sm)] border px-3 py-2 text-left text-xs leading-relaxed transition-colors',
                          isChecked
                            ? 'border-primary-border bg-primary-subtle/50 text-ink-secondary line-through'
                            : 'border-transparent bg-surface-elevated text-ink hover:border-hairline'
                        )}
                      >
                        {isChecked ? (
                          <CheckSquare
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        ) : (
                          <Square
                            className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                            aria-hidden="true"
                          />
                        )}
                        <span>{question}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Mandatory Non-Diagnostic Notice */}
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg p-3 text-xs text-warning-fg">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">{brief.mandatoryDisclaimer || clinicianDisclaimer}</p>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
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
      </section>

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
