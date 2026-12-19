'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  ChevronDown,
  ClipboardPlus,
  Download,
  FileText,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { BodyMapPicker, resolveBodyRegionLabel } from '@/components/forms/body-map-picker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  isPigmentedLesionBrief,
  resolveAbcdeMatrix,
  resolveIntakeEnumLabelAz,
  resolveLabMetrics,
  resolveMorphologyReadout,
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
  view?: 'ai' | 'intake';
  compact?: boolean;
  hidePhotos?: boolean;
  onAssessmentUpdated: (intakeId: string, nextAssessment: InspectedAiAssessment) => void;
  onAppendToClinicianNote?: (snippet: string) => void;
}

const LIKELIHOOD_BARS: Record<string, { weightPct: number; barClass: string }> = {
  primary_consideration: {
    weightPct: 84,
    barClass: 'bg-primary',
  },
  secondary_consideration: {
    weightPct: 52,
    barClass: 'bg-accent-warm',
  },
  rule_out: {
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
    tileClass: 'border-hairline bg-canvas',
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
    tileClass: 'border-hairline bg-surface-muted/50',
  },
};

const OMITTED_ANSWER_TOKENS = new Set([
  '',
  'unspecified',
  'not_specified',
  'quick_photo_submission',
  'prefer_not_to_say',
  'none',
]);

function formatAnswerValue(
  field: IntakeSchemaDefinition['steps'][number]['fields'][number],
  rawValue: unknown
): string {
  if (rawValue === undefined || rawValue === null) {
    return '—';
  }
  if (typeof rawValue === 'string' && OMITTED_ANSWER_TOKENS.has(rawValue.trim().toLowerCase())) {
    return '—';
  }
  const optionLabelByValue = new Map((field.options ?? []).map((opt) => [opt.value, opt.label.az]));

  if (Array.isArray(rawValue)) {
    const cleaned = rawValue.filter(
      (item) => !OMITTED_ANSWER_TOKENS.has(String(item).trim().toLowerCase())
    );
    if (cleaned.length === 0) return '—';
    if (field.name === 'affectedAreas') {
      return cleaned.map((item) => resolveBodyRegionLabel(String(item), 'az')).join(', ');
    }
    const resolved = cleaned
      .map((item) => resolveIntakeEnumLabelAz(String(item), optionLabelByValue))
      .filter((label) => label !== 'Qeyd edilməyib' && label !== '—');
    return resolved.length > 0 ? resolved.join(', ') : '—';
  }

  if (field.type === 'scale') {
    const num = Number(rawValue);
    if (!Number.isFinite(num) || num < 1) return '—';
    return `${String(num)} / 10`;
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
  view = 'ai',
  compact = false,
  hidePhotos = false,
  onAssessmentUpdated,
  onAppendToClinicianNote,
}: IntakeDetailPanelProps) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [checkedQuestions, setCheckedQuestions] = useState<Record<number, boolean>>({});
  const [questionsOpen, setQuestionsOpen] = useState(false);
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
  const isQuickPhoto =
    intake.answers.intakeMode === 'quick_photo' || intake.answers.intakeMode === 'quick_note';
  const attachments = intake.attachments ?? [];
  const imageAttachments = attachments.filter((att) => att.mimeType !== 'application/pdf');
  const documentAttachments = attachments.filter((att) => att.mimeType === 'application/pdf');
  const affectedAreas = useMemo(
    () =>
      Array.isArray(intake.answers.affectedAreas)
        ? intake.answers.affectedAreas.filter(
            (area) => !OMITTED_ANSWER_TOKENS.has(area.trim().toLowerCase()) && area !== 'other'
          )
        : [],
    [intake.answers.affectedAreas]
  );

  const assessmentContext = useMemo(
    () => ({
      chiefComplaintCategory: intake.answers.chiefComplaintCategory,
      specialtySlug: intake.specialtySlug,
      affectedAreas,
      clinicalNotes: intake.answers.clinicalNotes,
    }),
    [
      intake.answers.chiefComplaintCategory,
      intake.specialtySlug,
      affectedAreas,
      intake.answers.clinicalNotes,
    ]
  );

  const labMetrics = useMemo(() => (brief ? resolveLabMetrics(brief) : []), [brief]);
  const showAbcde = useMemo(
    () => (brief ? isPigmentedLesionBrief(brief, assessmentContext) : false),
    [brief, assessmentContext]
  );
  const abcdeTiles = useMemo(
    () => (brief && showAbcde ? resolveAbcdeMatrix(brief, assessmentContext) : []),
    [brief, showAbcde, assessmentContext]
  );
  const morphologyReadout = useMemo(
    () => (brief && !showAbcde ? resolveMorphologyReadout(brief, assessmentContext) : []),
    [brief, showAbcde, assessmentContext]
  );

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

  const primaryRedFlag = useMemo(() => {
    if (!brief || brief.redFlags.length === 0) return null;
    return brief.redFlags.find((f) => f.urgency === 'urgent_same_day') ?? brief.redFlags[0] ?? null;
  }, [brief]);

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

  const renderDocumentsList = () => {
    if (documentAttachments.length === 0) return null;
    return (
      <div className="space-y-2.5" data-testid="clinician-documents-section">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-semibold text-ink">
            <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Analiz və hesabat sənədləri</span>
          </p>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {documentAttachments.length} PDF
          </span>
        </div>

        <div className="divide-y divide-hairline border-y border-hairline">
          {documentAttachments.map((doc, idx) => (
            <a
              key={doc.id}
              href={`/api/clinician/attachments/${doc.id}`}
              download="pasiyent-senedi.pdf"
              data-testid={`clinician-pdf-download-${idx}`}
              className="flex min-h-[48px] items-center justify-between gap-3 py-2.5 transition-colors hover:text-primary"
            >
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    Analiz hesabatı · #{idx + 1}
                  </p>
                  <p className="font-mono text-xs text-ink-muted tabular-nums">
                    PDF · {formatAttachmentSize(doc.byteSize)}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-surface-elevated px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Yüklə</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    );
  };

  const renderLabBars = () => {
    if (labMetrics.length === 0) return null;
    return (
      <div data-testid="lab-biomarker-bars" className="divide-y divide-hairline">
        {labMetrics.map((metric, idx) => {
          const meta = LAB_STATUS_META[metric.status];
          const geom = computeLabBarGeometry(metric);
          return (
            <div
              key={`${metric.name}-${idx}`}
              data-testid={`lab-metric-row-${idx}`}
              className="py-3 first:pt-0 last:pb-0"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-medium text-ink">{metric.name}</span>
                  <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                    {metric.value} {metric.unit}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    {metric.refLabel}
                  </span>
                  <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                </div>
              </div>

              <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 rounded-full border border-success-fg/20 bg-success-bg"
                  style={{
                    left: `${geom.refStartPct}%`,
                    width: `${geom.refWidthPct}%`,
                  }}
                />
                <div
                  className={cn('clinical-bar-fill relative h-full rounded-full', meta.fillClass)}
                  style={{ width: `${geom.valuePct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  /* --------------------------------------------------------------------------
   * VIEW 2: Ön Anamnez — Clean 2-column key-value clinical sheet + Body Map
   * -------------------------------------------------------------------------- */
  if (view === 'intake') {
    return (
      <div
        data-testid="intake-anamnez-sheet"
        className={cn('grid grid-cols-1 gap-6', !compact && 'lg:grid-cols-12 lg:gap-8')}
      >
        <div className={cn('space-y-6', !compact && 'lg:col-span-7')}>
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-4">
            <div>
              <h4 className="font-serif text-xl font-medium text-ink">Ön Müayinə Məlumatları</h4>
              <p className="mt-1 text-sm text-ink-secondary">
                İxtisas: <span className="font-medium text-ink">{specialtyLabel}</span>
              </p>
            </div>
            {isQuickPhoto && <Badge variant="primary">Sürətli müraciət</Badge>}
          </div>

          {formattedFields.length > 0 ? (
            <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
              {formattedFields.map((item) => (
                <div
                  key={item.name}
                  className={cn(
                    'border-b border-hairline pb-3.5',
                    item.fullWidth && 'sm:col-span-2'
                  )}
                >
                  <dt className="text-xs font-medium text-ink-muted">{item.label}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-ink">
                    {item.severityScore !== undefined ? (
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                          {item.value}
                        </span>
                        <div className="h-2 max-w-[180px] flex-1 overflow-hidden rounded-full bg-surface-muted">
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
          ) : (
            <p className="text-sm text-ink-secondary">
              Əlavə yazılı anamnez məlumatı daxil edilməyib.
            </p>
          )}

          {renderDocumentsList()}
        </div>

        <div className={cn('space-y-4', !compact && 'lg:col-span-5')}>
          <div className="border-b border-hairline pb-3">
            <h5 className="text-sm font-semibold text-ink">Təsirlənən nahiyələr</h5>
          </div>

          {affectedAreas.length > 0 ? (
            <div className="space-y-4">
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
          ) : (
            <p className="text-sm text-ink-muted">Xüsusi anatomik nahiyə işarələnməyib.</p>
          )}
        </div>
      </div>
    );
  }

  /* --------------------------------------------------------------------------
   * VIEW 1: AI Xülasə — Calm, 3-Second Scannable Clinical Brief
   * -------------------------------------------------------------------------- */
  const hasPhotos = imageAttachments.length > 0;
  const showPhotosInPanel = hasPhotos && !hidePhotos;
  const hasLabOrDocs =
    labMetrics.length > 0 || documentAttachments.length > 0 || Boolean(brief?.documentFindings);
  const showLeftColumn = showPhotosInPanel || hasLabOrDocs || affectedAreas.length > 0;
  const topDifferentials = brief?.differentialConsiderations.slice(0, 3) ?? [];
  const hasVisualSection = Boolean(
    brief &&
    (brief.visualFindings ||
      brief.abcdeAssessment ||
      brief.imageQualityNote ||
      abcdeTiles.length > 0 ||
      (hasPhotos && morphologyReadout.length > 0))
  );

  return (
    <div className={cn('grid grid-cols-1 gap-6', !compact && 'lg:grid-cols-12 lg:gap-8')}>
      {/* LEFT COLUMN: Clean Photo Inspector OR Lab Biomarkers + PDFs OR Body Map */}
      {showLeftColumn && (
        <div className={cn('space-y-6', !compact && 'lg:col-span-5')}>
          {showPhotosInPanel && (
            <ClinicalPhotoInspector
              attachments={imageAttachments}
              focusRegions={brief?.visualFocusRegions}
              onOpenLightbox={(idx) => setLightboxIndex(idx)}
            />
          )}

          {!showPhotosInPanel && labMetrics.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2.5">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <FlaskConical className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Laborator göstəricilər</span>
                </p>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {labMetrics.length} biomarker
                </span>
              </div>
              {renderLabBars()}
            </div>
          )}

          {renderDocumentsList()}

          {!showPhotosInPanel && !hasLabOrDocs && affectedAreas.length > 0 && (
            <div className="space-y-3">
              <p className="border-b border-hairline pb-2.5 text-sm font-semibold text-ink">
                Təsirlənən nahiyələr
              </p>
              <div className="flex flex-wrap gap-1.5">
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
        </div>
      )}

      {/* RIGHT COLUMN: Ultra-Calm, Scannable Clinical Brief */}
      <section
        className={cn(
          'relative flex flex-col space-y-6',
          !compact && (showLeftColumn ? 'lg:col-span-7' : 'lg:col-span-12')
        )}
      >
        {retrying && (
          <div
            aria-hidden="true"
            className="clinical-shimmer absolute inset-x-0 top-0 h-1 rounded-full"
          />
        )}

        {/* Quiet Header — Zero Badge Clutter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h4 className="font-serif text-xl font-medium text-ink">Xülasə</h4>
            {assessment && assessment.status !== 'completed' && (
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            )}
            {brief && (hasUrgentRedFlag || hasPriorityRedFlag) && (
              <Badge variant={hasUrgentRedFlag ? 'danger' : 'warning'}>
                {hasUrgentRedFlag ? 'Təcili diqqət' : 'Prioritet baxış'}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {brief && onAppendToClinicianNote && (
              <button
                type="button"
                onClick={handleTransferSummaryToNote}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
              >
                {copiedToNoteState === 'summary' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-success-fg" aria-hidden="true" />
                    <span className="text-success-fg">Qeydə əlavə edildi</span>
                  </>
                ) : (
                  <>
                    <ClipboardPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Qeydə köçür</span>
                  </>
                )}
              </button>
            )}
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
              <span>{retrying ? 'Yenilənir...' : 'Yenilə'}</span>
            </Button>
          </div>
        </div>

        {retryError && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
          >
            {retryError}
          </div>
        )}

        {brief ? (
          <div className={cn('space-y-6', retrying && 'opacity-65 transition-opacity')}>
            {/* 1. Clean 2-3 Line Executive Summary */}
            <div className="space-y-3.5">
              <p className="text-[15px] leading-relaxed text-ink">{brief.clinicalSummary}</p>

              {/* Single Highlight Alert ONLY when red flags exist */}
              {primaryRedFlag && (
                <div
                  className={cn(
                    'flex items-start justify-between gap-3 rounded-[var(--radius-md)] border px-4 py-3',
                    primaryRedFlag.urgency === 'urgent_same_day'
                      ? 'border-danger-fg/30 bg-danger-bg text-danger-fg'
                      : 'border-warning-fg/25 bg-warning-bg text-warning-fg'
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">{primaryRedFlag.finding}</p>
                      <p className="text-xs leading-relaxed opacity-90">{primaryRedFlag.reason}</p>
                    </div>
                  </div>
                  <Badge
                    variant={primaryRedFlag.urgency === 'urgent_same_day' ? 'danger' : 'warning'}
                  >
                    {URGENCY_LABELS[primaryRedFlag.urgency] ?? primaryRedFlag.urgency}
                  </Badge>
                </div>
              )}
            </div>

            {/* 2. Top 3 Ranked Differential Bars (Clean Name + Subtle Bar + 1 Short Line) */}
            {topDifferentials.length > 0 && (
              <div className="space-y-3 border-t border-hairline pt-5">
                <h5 className="text-sm font-semibold text-ink">Diferensial mülahizələr</h5>
                <ul className="divide-y divide-hairline">
                  {topDifferentials.map((diff, idx) => {
                    const bar = LIKELIHOOD_BARS[diff.likelihoodBand] ?? {
                      weightPct: 40,
                      barClass: 'bg-ink-muted',
                    };
                    return (
                      <li key={idx} className="space-y-1.5 py-2.5 first:pt-0 last:pb-0">
                        <p className="text-sm font-medium text-ink">{diff.condition}</p>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className={cn('clinical-bar-fill h-full rounded-full', bar.barClass)}
                            style={{ width: `${bar.weightPct}%` }}
                          />
                        </div>
                        <p className="text-xs leading-relaxed text-ink-secondary">
                          {diff.rationale}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* 3. Context-Aware İlkin qiymətləndirmə (ABCDE ONLY for pigmented lesions; Morphology Readout for inflammatory cases) */}
            {hasVisualSection && (
              <div
                data-testid="ai-visual-findings-card"
                className="space-y-3.5 border-t border-hairline pt-5"
              >
                <h5 className="text-sm font-semibold text-ink">İlkin qiymətləndirmə</h5>

                {showAbcde && abcdeTiles.length > 0 ? (
                  <>
                    <div data-testid="abcde-visual-matrix" className="grid grid-cols-5 gap-2">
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
                              'flex cursor-pointer flex-col items-center rounded-[var(--radius-md)] border px-2 py-2.5 text-center transition-colors',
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
                            <span className="mt-0.5 line-clamp-1 text-[11px] text-ink-secondary">
                              {item.title}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {activeAbcdeCriterion && (
                      <p className="text-sm leading-relaxed text-ink-secondary">
                        <span className="font-semibold text-ink">
                          {activeAbcdeCriterion.letter} · {activeAbcdeCriterion.title}:
                        </span>{' '}
                        {activeAbcdeCriterion.note}
                      </p>
                    )}
                  </>
                ) : (
                  morphologyReadout.length > 0 && (
                    <dl
                      data-testid="clinical-morphology-readout"
                      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                    >
                      {morphologyReadout.map((item) => (
                        <div
                          key={item.label}
                          className="rounded-[var(--radius-md)] border border-hairline bg-canvas px-3.5 py-2.5"
                        >
                          <dt className="text-xs font-medium text-ink-muted">{item.label}</dt>
                          <dd className="mt-1 text-xs leading-relaxed font-medium text-ink">
                            {item.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )
                )}

                {brief.visualFindings && (
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    <span className="font-medium text-ink">Vizual müşahidələr:</span>{' '}
                    {brief.visualFindings}
                  </p>
                )}

                {brief.imageQualityNote && (
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Görüntü keyfiyyəti: {brief.imageQualityNote}
                  </p>
                )}
              </div>
            )}

            {/* Lab Summary & Biomarkers (when present) */}
            {(labMetrics.length > 0 || brief.documentFindings) && (
              <div
                data-testid="ai-document-findings-card"
                className="space-y-3 border-t border-hairline pt-5"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <FlaskConical className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Laborator göstəricilər</span>
                </p>

                {showPhotosInPanel && labMetrics.length > 0 && renderLabBars()}

                {brief.documentFindings && (
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    {brief.documentFindings}
                  </p>
                )}
              </div>
            )}

            {/* 4. Collapsible Suggested Questions + 1-Click Copy to Note */}
            {brief.suggestedFollowUpQuestions.length > 0 && (
              <div className="border-t border-hairline pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="toggle-suggested-questions"
                    aria-expanded={questionsOpen}
                    onClick={() => setQuestionsOpen((prev) => !prev)}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-sm font-medium text-ink transition-colors hover:text-primary"
                  >
                    <span>Tövsiyə olunan suallar</span>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      ({checkedCount}/{brief.suggestedFollowUpQuestions.length})
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 text-ink-muted transition-transform duration-200',
                        questionsOpen && 'rotate-180'
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {onAppendToClinicianNote && (
                    <button
                      type="button"
                      data-testid="copy-questions-to-note-btn"
                      onClick={handleTransferQuestionsToNote}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-primary/35 bg-primary-subtle px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-border/50"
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

                {questionsOpen && (
                  <ul className="mt-3 space-y-1.5" data-testid="interactive-question-checklist">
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
                              'flex w-full cursor-pointer items-start gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-sm leading-relaxed transition-colors',
                              isChecked
                                ? 'bg-primary-subtle/50 text-ink-secondary line-through'
                                : 'text-ink hover:bg-canvas'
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
                )}
              </div>
            )}

            {/* Quiet Non-Diagnostic Notice */}
            <p className="flex items-start gap-2 border-t border-hairline pt-4 text-xs leading-relaxed text-ink-muted">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning-fg"
                aria-hidden="true"
              />
              <span>{brief.mandatoryDisclaimer || clinicianDisclaimer}</span>
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-ink-secondary">
              {assessment?.status === 'skipped'
                ? 'Avtomatik klinik xülasə hazırda aktiv deyil. Aktiv edildikdən sonra "Yenilə" düyməsi ilə işə sala bilərsiniz.'
                : assessment?.status === 'failed'
                  ? 'AI xülasəsi hazırda yaradıla bilmədi. Zəhmət olmasa bir qədər sonra yenidən cəhd edin.'
                  : 'AI analiz nəticəsi hələ hazır deyil.'}
            </p>
            <p className="flex items-start gap-2 border-t border-hairline pt-4 text-xs leading-relaxed text-ink-muted">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning-fg"
                aria-hidden="true"
              />
              <span>{clinicianDisclaimer}</span>
            </p>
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
