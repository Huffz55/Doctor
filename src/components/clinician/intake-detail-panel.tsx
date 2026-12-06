'use client';

import { useState } from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type { InspectedAiAssessment, InspectedIntake } from '../../../scripts/lib/clinic-ops';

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
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return '—';
  }
  const optionLabelByValue = new Map((field.options ?? []).map((opt) => [opt.value, opt.label.az]));

  if (Array.isArray(rawValue)) {
    if (rawValue.length === 0) return 'Qeyd edilməyib';
    return rawValue.map((item) => optionLabelByValue.get(String(item)) ?? String(item)).join(', ');
  }

  if (field.type === 'scale') {
    return `${String(rawValue)} / 10`;
  }

  const str = String(rawValue);
  return optionLabelByValue.get(str) ?? str;
}

export function IntakeDetailPanel({
  intake,
  schema,
  clinicianDisclaimer,
  onAssessmentUpdated,
}: IntakeDetailPanelProps) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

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

  return (
    <div className="grid grid-cols-1 gap-6 border-t border-hairline bg-surface-subtle/60 p-5 lg:grid-cols-12">
      {/* Left: Decrypted Intake Answers */}
      <div className="space-y-4 rounded-[var(--radius-md)] border border-hairline bg-canvas p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h4 className="font-serif text-lg font-medium text-ink">Şifrələnmiş Ön Anamnez</h4>
            <p className="text-xs text-ink-muted">
              İxtisas:{' '}
              <span className="font-medium text-ink-secondary">{intake.specialtySlug}</span> ·
              Razılıq: <span className="font-mono">{intake.consentVersion}</span>
            </p>
          </div>
          <Badge variant="neutral">
            {intake.source === 'post_booking' ? 'Qəbula bağlı' : 'Müstəqil'}
          </Badge>
        </div>

        <dl className="space-y-3 text-sm">
          {schema.steps.flatMap((step) =>
            step.fields.map((field) => {
              const value = answersRecord[field.name];
              const formatted = formatAnswerValue(field, value);
              if (formatted === '—' && !field.required) {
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
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h4 className="font-serif text-lg font-medium text-ink">AI Klinik Xülasə</h4>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            </div>
            {assessment && (
              <p className="font-mono text-xs text-ink-muted">
                {assessment.provider}
                {assessment.modelName ? ` · ${assessment.modelName}` : ''}
                {assessment.latencyMs ? ` · ${assessment.latencyMs}ms` : ''}
                {assessment.errorCode ? ` · ${assessment.errorCode}` : ''}
              </p>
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

            {/* Red Flags */}
            {assessment.brief.redFlags.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-danger-fg">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>Diqqət tələb edən əlamətlər ({assessment.brief.redFlags.length})</span>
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
                ? 'AI analiz provayderi aktiv olmadığı üçün avtomatik xülasə yaradılmayıb. Provayder aktiv edildikdən sonra "AI analizini yenilə" düyməsi ilə işə sala bilərsiniz.'
                : assessment?.status === 'failed'
                  ? `AI analizi zamanı xəta baş verdi (${assessment.errorCode ?? 'PROVIDER_ERROR'}). Yenidən cəhd edə bilərsiniz.`
                  : 'AI analiz nəticəsi hələ hazır deyil.'}
            </p>
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-warning-fg/25 bg-warning-bg p-3 text-xs text-warning-fg">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">{clinicianDisclaimer}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
