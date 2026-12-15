'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  Check,
  ClipboardList,
  History,
  Lock,
  MessageCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type { ClinicianRole } from '@/lib/auth/clinician-session';
import { formatHumanDate } from '@/lib/i18n/format-date';
import {
  computeFollowUpPresetDate,
  FOLLOW_UP_REASONS,
  type FollowUpStatus,
} from '@/lib/scheduling/clinic-dates';
import { cn } from '@/lib/utils';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type { InspectedAiAssessment, InspectedAppointment } from '../../../scripts/lib/clinic-ops';
import { AftercareModal } from './aftercare-modal';
import { IntakeDetailPanel } from './intake-detail-panel';

interface PatientDossierFocusViewProps {
  role: ClinicianRole;
  initialAppointment: InspectedAppointment;
  relatedVisits: InspectedAppointment[];
  intakeSchema: IntakeSchemaDefinition;
  clinicianDisclaimer: string;
}

const STATUS_META: Record<
  string,
  { label: string; variant: 'warning' | 'success' | 'primary' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Gözləmədə', variant: 'warning' },
  confirmed: { label: 'Təsdiqlənmiş', variant: 'primary' },
  completed: { label: 'Tamamlanmış', variant: 'success' },
  cancelled: { label: 'Ləğv edilib', variant: 'danger' },
  rescheduled: { label: 'Dəyişdirilib', variant: 'neutral' },
  no_show: { label: 'Gəlməyib', variant: 'neutral' },
};

const TIME_WINDOW_SHORT: Record<string, string> = {
  morning: '09:00–11:30',
  midday: '11:30–14:00',
  afternoon: '14:00–16:00',
  any: 'İstənilən saat',
};

const FOLLOW_UP_STATUS_META: Record<
  FollowUpStatus,
  { label: string; variant: 'warning' | 'primary' | 'success' }
> = {
  pending: { label: 'Gözləyir', variant: 'warning' },
  contacted: { label: 'Xəbər verildi', variant: 'primary' },
  booked: { label: 'Qəbula yazıldı', variant: 'success' },
};

type FocusTab = 'ai' | 'intake' | 'notes';

function buildWhatsappUrl(appt: InspectedAppointment): string {
  const digits = appt.patientPhone.replace(/\D/g, '');
  const formattedDate = formatHumanDate(appt.preferredDate, 'az', { includeYear: true });
  const locationText =
    appt.consultationType === 'online'
      ? 'Format: Onlayn konsultasiya.'
      : `Qəbul məkanı: ${appt.city} — ${appt.locationName}.`;
  const text = `Salam ${appt.patientName}, Dr. Pərviz Dadaşovun klinikasına ${formattedDate} tarixli müraciətiniz ${appt.referenceCode} təsdiqləndi. ${locationText}`;
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
}

export function PatientDossierFocusView({
  role,
  initialAppointment,
  relatedVisits,
  intakeSchema,
  clinicianDisclaimer,
}: PatientDossierFocusViewProps) {
  const isDoctor = role === 'doctor';
  const [appt, setAppt] = useState<InspectedAppointment>(initialAppointment);
  const hasIntake = isDoctor && Boolean(appt.intake);
  const [activeTab, setActiveTab] = useState<FocusTab>(hasIntake ? 'ai' : 'notes');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [noteDraft, setNoteDraft] = useState(appt.clinicianNote ?? '');
  const [savingNote, setSavingNote] = useState(false);
  const [savedNote, setSavedNote] = useState(false);
  const [noteTransferred, setNoteTransferred] = useState(false);

  const [followUpDate, setFollowUpDate] = useState(appt.followUpDate ?? '');
  const [followUpReason, setFollowUpReason] = useState(appt.followUpReason ?? FOLLOW_UP_REASONS[0]);
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>(
    appt.followUpStatus ?? 'pending'
  );
  const [savingRecall, setSavingRecall] = useState(false);
  const [savedRecall, setSavedRecall] = useState(false);
  const [aftercareOpen, setAftercareOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const statusMeta = STATUS_META[appt.status] ?? {
    label: appt.status,
    variant: 'neutral' as const,
  };
  const isReturning = relatedVisits.length >= 2;

  const handleStatusChange = async (nextStatus: string) => {
    setUpdatingStatus(true);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/clinician/appointments/${appt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setErrorBanner(json.message ?? 'Status yenilənə bilmədi.');
        return;
      }
      setAppt((prev) => ({ ...prev, status: nextStatus }));
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveNote = async () => {
    setSavingNote(true);
    setSavedNote(false);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/clinician/appointments/${appt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clinicianNote: noteDraft }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: { clinicianNote?: string | null };
      };
      if (!res.ok || !json.ok) {
        setErrorBanner(json.message ?? 'Həkim qeydi yadda saxlanıla bilmədi.');
        return;
      }
      const nextNote = json.data?.clinicianNote ?? null;
      setAppt((prev) => ({ ...prev, clinicianNote: nextNote }));
      setNoteDraft(nextNote ?? '');
      setSavedNote(true);
      setNoteTransferred(false);
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleSaveRecall = async () => {
    setSavingRecall(true);
    setSavedRecall(false);
    setErrorBanner(null);
    try {
      const hasDate = followUpDate.trim().length === 10;
      const res = await fetch(`/api/clinician/appointments/${appt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followUpDate: hasDate ? followUpDate.trim() : null,
          followUpReason: hasDate ? followUpReason.trim() || FOLLOW_UP_REASONS[0] : null,
          followUpStatus: hasDate ? followUpStatus : null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: {
          followUpDate: string | null;
          followUpReason: string | null;
          followUpStatus: FollowUpStatus | null;
        };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorBanner(json.message ?? 'Nəzarət çağırışı yadda saxlanıla bilmədi.');
        return;
      }
      setAppt((prev) => ({
        ...prev,
        followUpDate: json.data!.followUpDate,
        followUpReason: json.data!.followUpReason,
        followUpStatus: json.data!.followUpStatus,
      }));
      setSavedRecall(true);
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setSavingRecall(false);
    }
  };

  const handleAssessmentUpdated = (_intakeId: string, nextAssessment: InspectedAiAssessment) => {
    setAppt((prev) =>
      prev.intake ? { ...prev, intake: { ...prev.intake, aiAssessment: nextAssessment } } : prev
    );
  };

  const handleAppendNoteFromAi = (snippet: string) => {
    setNoteDraft((prev) => {
      const current = prev.trim();
      return current.length > 0 ? `${current}\n\n${snippet}` : snippet;
    });
    setSavedNote(false);
    setNoteTransferred(true);
  };

  return (
    <div data-testid="patient-focus-dossier" className="min-h-screen bg-surface-subtle">
      {/* Calm Focused Header Bar — Zero Queue Clutter */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-surface-elevated">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/clinician"
                data-testid="back-to-appointments-link"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:text-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Qəbullara qayıt</span>
              </Link>

              <span className="rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2 py-0.5 font-mono text-xs text-ink-secondary">
                {appt.referenceCode}
              </span>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-0.5">
              <h1 className="font-serif text-xl font-medium text-ink sm:text-2xl">
                {appt.patientName}
              </h1>
              <p className="text-xs text-ink-secondary sm:text-sm">
                <span className="font-medium text-ink">
                  {appt.consultationType === 'online' ? 'Onlayn konsultasiya' : appt.city}
                </span>
                {' · '}
                <span className="tabular-nums">
                  {formatHumanDate(appt.preferredDate, 'az', { includeYear: true })}
                </span>
                {' · '}
                <span className="tabular-nums">
                  {TIME_WINDOW_SHORT[appt.preferredTimeWindow] ?? appt.preferredTimeWindow}
                </span>
                {' · '}
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {appt.patientPhone}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36 shrink-0">
              <NativeSelect
                aria-label={`${appt.referenceCode} statusu`}
                value={appt.status}
                disabled={updatingStatus}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="min-h-[38px] py-1 text-xs"
              >
                <option value="pending">Gözləmədə</option>
                <option value="confirmed">Təsdiqlənmiş</option>
                <option value="completed">Tamamlanmış</option>
                <option value="cancelled">Ləğv edilib</option>
              </NativeSelect>
            </div>

            <a
              href={buildWhatsappUrl(appt)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>

            {isDoctor && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setAftercareOpen(true)}
              >
                <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Baxım təlimatı</span>
              </Button>
            )}
          </div>
        </div>

        {/* Clean Horizontal Dossier Tabs */}
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline">
            <div
              role="tablist"
              aria-label="Pasiyent dosyesi bölmələri"
              className="flex items-center gap-6"
            >
              {hasIntake && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'ai'}
                    data-testid="focus-tab-ai"
                    onClick={() => setActiveTab('ai')}
                    className={cn(
                      '-mb-px inline-flex min-h-[46px] cursor-pointer items-center border-b-2 text-sm transition-colors',
                      activeTab === 'ai'
                        ? 'border-primary font-semibold text-primary'
                        : 'border-transparent font-medium text-ink-secondary hover:text-ink'
                    )}
                  >
                    AI Xülasə
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'intake'}
                    data-testid="focus-tab-intake"
                    onClick={() => setActiveTab('intake')}
                    className={cn(
                      '-mb-px inline-flex min-h-[46px] cursor-pointer items-center border-b-2 text-sm transition-colors',
                      activeTab === 'intake'
                        ? 'border-primary font-semibold text-primary'
                        : 'border-transparent font-medium text-ink-secondary hover:text-ink'
                    )}
                  >
                    Ön Anamnez
                  </button>
                </>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'notes'}
                data-testid="focus-tab-notes"
                onClick={() => setActiveTab('notes')}
                className={cn(
                  '-mb-px inline-flex min-h-[46px] cursor-pointer items-center gap-2 border-b-2 text-sm transition-colors',
                  activeTab === 'notes'
                    ? 'border-primary font-semibold text-primary'
                    : 'border-transparent font-medium text-ink-secondary hover:text-ink'
                )}
              >
                <span>Qeyd və nəzarət</span>
                {noteTransferred && (
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success-fg" />
                )}
              </button>
            </div>

            {noteTransferred && activeTab !== 'notes' && (
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] bg-success-bg px-2.5 py-1 text-xs font-medium text-success-fg transition-opacity hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Qeydə köçürüldü — Bax</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Full-Canvas Single-Patient Dossier Body */}
      <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
        {errorBanner && (
          <div
            role="alert"
            className="mb-5 rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
          >
            {errorBanner}
          </div>
        )}

        <div className="rounded-2xl border border-hairline bg-surface-elevated p-5 shadow-[0_12px_36px_-24px_rgba(9,34,53,0.14)] sm:p-8">
          {hasIntake && appt.intake && activeTab === 'ai' && (
            <IntakeDetailPanel
              intake={appt.intake}
              schema={intakeSchema}
              clinicianDisclaimer={clinicianDisclaimer}
              view="ai"
              onAssessmentUpdated={handleAssessmentUpdated}
              onAppendToClinicianNote={handleAppendNoteFromAi}
            />
          )}

          {hasIntake && appt.intake && activeTab === 'intake' && (
            <IntakeDetailPanel
              intake={appt.intake}
              schema={intakeSchema}
              clinicianDisclaimer={clinicianDisclaimer}
              view="intake"
              onAssessmentUpdated={handleAssessmentUpdated}
            />
          )}

          {activeTab === 'notes' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                {isDoctor && (
                  <div className="space-y-3 border-b border-hairline pb-6">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="focus-clinician-note"
                        className="flex items-center gap-2 text-sm font-semibold text-ink"
                      >
                        <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Şəxsi həkim qeydi</span>
                      </label>
                      <span className="text-xs text-ink-muted">Yalnız həkim üçün məxfi</span>
                    </div>
                    <Textarea
                      id="focus-clinician-note"
                      rows={6}
                      value={noteDraft}
                      onChange={(e) => {
                        setNoteDraft(e.target.value);
                        if (savedNote) setSavedNote(false);
                      }}
                      placeholder="Müayinə sonrası müşahidə, müalicə planı və ya nəzarət tarixi qeydi..."
                      className="text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-success-fg">
                        {savedNote ? 'Həkim qeydi yadda saxlanıldı.' : ''}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        disabled={savingNote}
                        onClick={handleSaveNote}
                      >
                        {savingNote ? 'Yadda saxlanılır...' : 'Qeydi yadda saxla'}
                      </Button>
                    </div>
                  </div>
                )}

                {isReturning && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <History className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Müraciət tarixçəsi</span>
                      </h2>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {relatedVisits.length} qəbul
                      </span>
                    </div>
                    <ol className="space-y-2.5 border-l border-primary-border pl-4">
                      {relatedVisits.map((visit) => {
                        const visitStatus = STATUS_META[visit.status] ?? {
                          label: visit.status,
                          variant: 'neutral' as const,
                        };
                        return (
                          <li
                            key={visit.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-sm"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-medium text-ink tabular-nums">
                                {formatHumanDate(visit.preferredDate, 'az', { includeYear: true })}
                              </span>
                              <span className="rounded-[var(--radius-sm)] border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-xs text-ink-secondary">
                                {visit.referenceCode}
                              </span>
                              {visit.id === appt.id && (
                                <span className="text-xs font-semibold text-primary">Cari</span>
                              )}
                            </div>
                            <Badge variant={visitStatus.variant}>{visitStatus.label}</Badge>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}
              </div>

              <div className="space-y-4 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <CalendarPlus className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Nəzarət çağırışı</span>
                  </h2>
                  {appt.followUpStatus && (
                    <Badge variant={FOLLOW_UP_STATUS_META[appt.followUpStatus].variant}>
                      {FOLLOW_UP_STATUS_META[appt.followUpStatus].label}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { months: 1 as const, label: '1 ay sonra' },
                      { months: 3 as const, label: '3 ay sonra' },
                      { months: 6 as const, label: '6 ay sonra' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.months}
                      type="button"
                      onClick={() => {
                        setFollowUpDate(computeFollowUpPresetDate(preset.months));
                        setFollowUpStatus('pending');
                        setSavedRecall(false);
                      }}
                      className="min-h-[34px] cursor-pointer rounded-[var(--radius-sm)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="focus-recall-date"
                      className="block text-xs font-medium text-ink-muted"
                    >
                      Nəzarət tarixi
                    </label>
                    <Input
                      id="focus-recall-date"
                      type="date"
                      value={followUpDate}
                      onChange={(e) => {
                        setFollowUpDate(e.target.value);
                        setSavedRecall(false);
                      }}
                      className="min-h-[40px] font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="focus-recall-reason"
                      className="block text-xs font-medium text-ink-muted"
                    >
                      Çağırış səbəbi
                    </label>
                    <NativeSelect
                      id="focus-recall-reason"
                      value={followUpReason}
                      onChange={(e) => {
                        setFollowUpReason(e.target.value);
                        setSavedRecall(false);
                      }}
                      className="min-h-[40px] py-1 text-xs"
                    >
                      {FOLLOW_UP_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-success-fg">
                    {savedRecall ? 'Nəzarət çağırışı yadda saxlanıldı.' : ''}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingRecall}
                    onClick={handleSaveRecall}
                  >
                    {savingRecall ? 'Yadda saxlanılır...' : 'Yadda saxla'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {aftercareOpen && (
        <AftercareModal
          appointmentId={appt.id}
          referenceCode={appt.referenceCode}
          patientName={appt.patientName}
          onClose={() => setAftercareOpen(false)}
        />
      )}
    </div>
  );
}
