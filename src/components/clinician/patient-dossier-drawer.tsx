'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  CalendarPlus,
  Check,
  ClipboardList,
  Clock,
  Copy,
  History,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldAlert,
  Star,
  Video,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { resolveSpecialtyLabelAz } from '@/lib/clinical/intake-labels';
import { formatHumanDate } from '@/lib/i18n/format-date';
import {
  computeFollowUpPresetDate,
  FOLLOW_UP_REASONS,
  isTomorrowInBaku,
  type FollowUpStatus,
} from '@/lib/scheduling/clinic-dates';
import { cn } from '@/lib/utils';
import { buildGoogleCalendarTemplateUrl } from '@/modules/calendar/google-calendar-url';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type {
  InspectedAiAssessment,
  InspectedAppointment,
  InspectedIntake,
} from '../../../scripts/lib/clinic-ops';
import { ClinicalImageLightbox } from './clinical-image-lightbox';
import { ClinicalPhotoInspector } from './clinical-photo-inspector';
import { IntakeDetailPanel } from './intake-detail-panel';

export type DossierTab = 'ai' | 'intake' | 'notes';
export type StandaloneTab = 'ai' | 'intake';

export interface RecallDraft {
  followUpDate: string;
  followUpReason: string;
  followUpStatus: FollowUpStatus;
}

const STATUS_STYLE: Record<string, { label: string; toneClass: string; dotClass: string }> = {
  pending: {
    label: 'Gözləmədə',
    toneClass: 'studio-tone-pending',
    dotClass: 'studio-dot-pending',
  },
  confirmed: {
    label: 'Təsdiqlənmiş',
    toneClass: 'studio-tone-confirmed',
    dotClass: 'studio-dot-confirmed',
  },
  completed: {
    label: 'Tamamlanmış',
    toneClass: 'studio-tone-completed',
    dotClass: 'studio-dot-completed',
  },
  cancelled: {
    label: 'Ləğv edilib',
    toneClass: 'studio-tone-cancelled',
    dotClass: 'studio-dot-cancelled',
  },
  rescheduled: {
    label: 'Dəyişdirilib',
    toneClass: 'studio-tone-neutral',
    dotClass: 'studio-dot-neutral',
  },
  no_show: {
    label: 'Gəlməyib',
    toneClass: 'studio-tone-neutral',
    dotClass: 'studio-dot-neutral',
  },
};

const TIME_WINDOW_SHORT: Record<string, string> = {
  morning: '09:00–11:30',
  midday: '11:30–14:00',
  afternoon: '14:00–16:00',
  any: 'İstənilən saat',
};

const FOLLOW_UP_STATUS_META: Record<FollowUpStatus, { label: string; toneClass: string }> = {
  pending: { label: 'Gözləyir', toneClass: 'studio-tone-pending' },
  contacted: { label: 'Xəbər verildi', toneClass: 'studio-tone-confirmed' },
  booked: { label: 'Qəbula yazıldı', toneClass: 'studio-tone-completed' },
};

function useDossierModalLifecycle(onClose: () => void, suspendEscapeClose = false) {
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add('studio-scroll-locked');
    document.body.classList.add('studio-scroll-locked');

    return () => {
      document.documentElement.classList.remove('studio-scroll-locked');
      document.body.classList.remove('studio-scroll-locked');
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (suspendEscapeClose) return;
      if (document.querySelector('[role="dialog"][data-nested-modal="true"]')) return;
      onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, suspendEscapeClose]);
}

interface PatientDossierDrawerProps {
  appointment: InspectedAppointment;
  isDoctor: boolean;
  relatedVisits: InspectedAppointment[];
  intakeSchema: IntakeSchemaDefinition;
  clinicianDisclaimer: string;
  activeTab: DossierTab;
  onChangeTab: (tab: DossierTab) => void;
  updatingStatus: boolean;
  onStatusChange: (appointmentId: string, nextStatus: string) => void;
  noteDraft: string;
  onNoteDraftChange: (value: string) => void;
  savingNote: boolean;
  savedNote: boolean;
  noteTransferredNotice: boolean;
  onSaveNote: () => void;
  onAppendNoteFromAi: (snippet: string) => void;
  recallDraft: RecallDraft;
  onRecallDraftChange: (patch: Partial<RecallDraft>) => void;
  savingRecall: boolean;
  savedRecall: boolean;
  onSaveRecall: () => void;
  reviewInvite: { publicPath: string; publicUrl: string; whatsappUrl: string } | null;
  reviewInviteLoading: boolean;
  copiedInvite: boolean;
  onGenerateReviewInvite: () => void;
  onCopyReviewInvite: () => void;
  onOpenAftercare: () => void;
  onAssessmentUpdated: (intakeId: string, nextAssessment: InspectedAiAssessment) => void;
  whatsappConfirmationUrl: string;
  whatsappTomorrowReminderUrl: string;
  whatsappRecallUrl: string;
  suspendEscapeClose?: boolean;
  onClose: () => void;
}

export function PatientDossierDrawer({
  appointment: appt,
  isDoctor,
  relatedVisits,
  intakeSchema,
  clinicianDisclaimer,
  activeTab,
  onChangeTab,
  updatingStatus,
  onStatusChange,
  noteDraft,
  onNoteDraftChange,
  savingNote,
  savedNote,
  noteTransferredNotice,
  onSaveNote,
  onAppendNoteFromAi,
  recallDraft,
  onRecallDraftChange,
  savingRecall,
  savedRecall,
  onSaveRecall,
  reviewInvite,
  reviewInviteLoading,
  copiedInvite,
  onGenerateReviewInvite,
  onCopyReviewInvite,
  onOpenAftercare,
  onAssessmentUpdated,
  whatsappConfirmationUrl,
  whatsappTomorrowReminderUrl,
  whatsappRecallUrl,
  suspendEscapeClose = false,
  onClose,
}: PatientDossierDrawerProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useDossierModalLifecycle(onClose, suspendEscapeClose || lightboxIndex !== null);

  const statusMeta = STATUS_STYLE[appt.status] ?? {
    label: appt.status,
    toneClass: 'studio-tone-neutral',
    dotClass: 'studio-dot-neutral',
  };
  const hasIntake = isDoctor && Boolean(appt.intake);
  const imageAttachments = isDoctor
    ? (appt.intake?.attachments ?? []).filter((a) => a.mimeType !== 'application/pdf')
    : [];
  const hasPhotos = imageAttachments.length > 0;
  const isReturning = relatedVisits.length >= 2;
  const isTomorrow =
    (appt.status === 'pending' || appt.status === 'confirmed') &&
    isTomorrowInBaku(appt.preferredDate);
  const redFlags = isDoctor ? (appt.intake?.aiAssessment?.redFlagCount ?? 0) : 0;

  const googleCalendarUrl = buildGoogleCalendarTemplateUrl({
    referenceCode: appt.referenceCode,
    preferredDate: appt.preferredDate,
    preferredTimeWindow: appt.preferredTimeWindow as 'morning' | 'midday' | 'afternoon' | 'any',
    consultationType: appt.consultationType as 'in_clinic' | 'regional' | 'online',
    locationName: appt.locationName,
    city: appt.city,
    specialtyTitle: appt.specialtyTitle,
    patientName: appt.patientName,
    locale: 'az',
  });

  const quickStatusActions: Array<{ value: string; label: string; activeTone: string }> = [
    { value: 'pending', label: 'Gözləmədə', activeTone: 'studio-tone-pending' },
    { value: 'confirmed', label: 'Təsdiqlə', activeTone: 'studio-tone-confirmed' },
    { value: 'completed', label: 'Tamamlandı', activeTone: 'studio-tone-completed' },
    { value: 'cancelled', label: 'Ləğv et', activeTone: 'studio-tone-cancelled' },
  ];

  const renderStructuredBody = () => (
    <div className="space-y-5">
      {/* Visit Metadata & Clinical Context Card */}
      <div className="studio-surface-soft space-y-3.5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
              statusMeta.toneClass
            )}
          >
            <span
              className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dotClass)}
              aria-hidden="true"
            />
            {statusMeta.label}
          </span>

          {isReturning && (
            <span
              data-testid={`returning-patient-badge-${appt.referenceCode}`}
              className="studio-tone-neutral inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium"
            >
              <History className="h-3 w-3" aria-hidden="true" />
              Təkrar pasiyent ({relatedVisits.length})
            </span>
          )}

          {appt.patientConfirmedAt && (
            <span
              data-testid={`attendance-confirmed-badge-${appt.referenceCode}`}
              className="studio-tone-confirmed inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium"
            >
              <Check className="h-3 w-3" aria-hidden="true" />
              İştirak təsdiqləndi
            </span>
          )}

          {redFlags > 0 && (
            <span className="studio-tone-urgent inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              {redFlags} diqqət
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
          <div className="flex items-center gap-2 text-ink">
            <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className="tabular-nums">
              {formatHumanDate(appt.preferredDate, 'az', { includeYear: true })} ·{' '}
              {TIME_WINDOW_SHORT[appt.preferredTimeWindow] ?? appt.preferredTimeWindow}
            </span>
          </div>

          <div className="flex items-center gap-2 text-ink">
            {appt.consultationType === 'online' ? (
              <Video className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            )}
            <span className="truncate">
              {appt.consultationType === 'online'
                ? 'Onlayn konsultasiya'
                : `${appt.city} · ${appt.locationName}`}
            </span>
          </div>

          <div className="flex items-center gap-2 text-ink-secondary">
            <Phone className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className="font-mono tabular-nums">{appt.patientPhone}</span>
          </div>

          {appt.specialtyTitle && (
            <div className="flex items-center gap-2 text-ink-secondary">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50"
                aria-hidden="true"
              />
              <span className="truncate">{appt.specialtyTitle}</span>
            </div>
          )}
        </div>

        {/* Patient Change Request Notice */}
        {appt.patientRequestType && (
          <div
            data-testid={`change-request-badge-${appt.referenceCode}`}
            className={cn(
              'flex items-start gap-2 rounded-xl border px-3 py-2 text-xs',
              appt.patientRequestType === 'cancel' ? 'studio-tone-cancelled' : 'studio-tone-pending'
            )}
          >
            <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                {appt.patientRequestType === 'cancel'
                  ? 'Ləğv etmə istəyi'
                  : `Tarix dəyişikliyi istəyi${
                      appt.patientRequestedDate
                        ? ` · ${formatHumanDate(appt.patientRequestedDate, 'az')}`
                        : ''
                    }`}
              </p>
              {appt.patientRequestNote && <p className="opacity-90">{appt.patientRequestNote}</p>}
            </div>
          </div>
        )}

        {!appt.patientRequestType && appt.patientRequestNote && (
          <p className="border-t border-hairline/70 pt-2.5 text-xs text-ink-secondary">
            <span className="font-medium text-ink">Pasiyent qeydi:</span> {appt.patientRequestNote}
          </p>
        )}

        {/* Quick Utility Links */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-hairline/70 pt-3">
          <a
            href={whatsappConfirmationUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`drawer-whatsapp-confirm-${appt.referenceCode}`}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-hairline bg-surface-elevated px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary"
          >
            <MessageCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>WhatsApp təsdiq</span>
          </a>

          {isTomorrow && (
            <a
              href={whatsappTomorrowReminderUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`whatsapp-tomorrow-reminder-${appt.referenceCode}`}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-primary-border bg-primary-subtle px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-border/40"
            >
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sabah xatırlatma</span>
            </a>
          )}

          {appt.status === 'confirmed' && (
            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`google-calendar-btn-${appt.referenceCode}`}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-hairline bg-surface-elevated px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Google Təqvim</span>
            </a>
          )}

          {(appt.status === 'confirmed' || appt.status === 'completed') && (
            <button
              type="button"
              data-testid={`review-invite-btn-${appt.referenceCode}`}
              disabled={reviewInviteLoading}
              onClick={onGenerateReviewInvite}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-surface-elevated px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
            >
              <Star className="h-3.5 w-3.5 text-accent-warm-ink" aria-hidden="true" />
              <span>{reviewInviteLoading ? 'Hazırlanır...' : 'Rəy dəvəti'}</span>
            </button>
          )}

          {isDoctor && (
            <button
              type="button"
              data-testid={`open-aftercare-${appt.referenceCode}`}
              onClick={onOpenAftercare}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-surface-elevated px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary"
            >
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Baxım təlimatı</span>
            </button>
          )}
        </div>
      </div>

      {/* Review Invite Ready Banner */}
      {reviewInvite && (
        <div
          data-testid={`review-invite-ready-${appt.referenceCode}`}
          data-public-path={reviewInvite.publicPath}
          className="flex flex-col gap-3 rounded-2xl border border-primary-border bg-primary-subtle/50 p-4"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-primary">Rəy dəvəti hazırdır</p>
            <p className="text-xs text-ink-secondary">
              Pasiyentə WhatsApp vasitəsilə göndərin və ya keçidi paylaşın.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={reviewInvite.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`review-invite-whatsapp-${appt.referenceCode}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp ilə göndər</span>
            </a>
            <button
              type="button"
              onClick={onCopyReviewInvite}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-surface-elevated px-3 text-xs font-medium text-ink transition-colors hover:border-primary"
            >
              {copiedInvite ? (
                <>
                  <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Kopyalandı</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Keçidi kopyala</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Dossier Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline">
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
                data-testid={`dossier-tab-ai-${appt.referenceCode}`}
                onClick={() => onChangeTab('ai')}
                className={cn(
                  '-mb-px inline-flex min-h-[42px] cursor-pointer items-center border-b-2 text-sm transition-colors',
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
                data-testid={`dossier-tab-intake-${appt.referenceCode}`}
                onClick={() => onChangeTab('intake')}
                className={cn(
                  '-mb-px inline-flex min-h-[42px] cursor-pointer items-center border-b-2 text-sm transition-colors',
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
            data-testid={`dossier-tab-notes-${appt.referenceCode}`}
            onClick={() => onChangeTab('notes')}
            className={cn(
              '-mb-px inline-flex min-h-[42px] cursor-pointer items-center gap-2 border-b-2 text-sm transition-colors',
              activeTab === 'notes'
                ? 'border-primary font-semibold text-primary'
                : 'border-transparent font-medium text-ink-secondary hover:text-ink'
            )}
          >
            <span>Qeyd və nəzarət</span>
            {noteTransferredNotice && (
              <span aria-hidden="true" className="studio-dot-confirmed h-2 w-2 rounded-full" />
            )}
          </button>
        </div>

        {noteTransferredNotice && activeTab !== 'notes' && (
          <button
            type="button"
            onClick={() => onChangeTab('notes')}
            className="studio-tone-confirmed mb-1.5 inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
          >
            <Check className="h-3 w-3" aria-hidden="true" />
            <span>Qeydə köçürüldü</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Tab Panel Body */}
      <div key={activeTab} className="studio-view-enter">
        {hasIntake && appt.intake && activeTab === 'ai' && (
          <IntakeDetailPanel
            intake={appt.intake}
            schema={intakeSchema}
            clinicianDisclaimer={clinicianDisclaimer}
            view="ai"
            compact={hasPhotos}
            hidePhotos={hasPhotos}
            onAssessmentUpdated={onAssessmentUpdated}
            onAppendToClinicianNote={onAppendNoteFromAi}
          />
        )}

        {hasIntake && appt.intake && activeTab === 'intake' && (
          <IntakeDetailPanel
            intake={appt.intake}
            schema={intakeSchema}
            clinicianDisclaimer={clinicianDisclaimer}
            view="intake"
            compact={hasPhotos}
            hidePhotos={hasPhotos}
            onAssessmentUpdated={onAssessmentUpdated}
          />
        )}

        {activeTab === 'notes' && (
          <div className="space-y-6">
            {isDoctor && (
              <div
                data-testid={`clinician-note-panel-${appt.referenceCode}`}
                className="space-y-3 border-b border-hairline pb-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`clinician-note-${appt.id}`}
                    className="flex items-center gap-2 text-sm font-semibold text-ink"
                  >
                    <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Şəxsi həkim qeydi</span>
                  </label>
                  <span className="text-xs text-ink-muted">Yalnız həkim üçün məxfi</span>
                </div>
                <Textarea
                  id={`clinician-note-${appt.id}`}
                  data-testid={`clinician-note-input-${appt.referenceCode}`}
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => onNoteDraftChange(e.target.value)}
                  placeholder="Müayinə sonrası müşahidə, müalicə planı və ya nəzarət tarixi qeydi..."
                  className="rounded-xl text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-primary">
                    {savedNote ? 'Həkim qeydi yadda saxlanıldı.' : ''}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    data-testid={`clinician-note-save-${appt.referenceCode}`}
                    disabled={savingNote}
                    onClick={onSaveNote}
                    className="rounded-xl"
                  >
                    {savingNote ? 'Yadda saxlanılır...' : 'Qeydi yadda saxla'}
                  </Button>
                </div>
              </div>
            )}

            {/* Recall / Follow-up Controls */}
            <div
              data-testid={`recall-panel-${appt.referenceCode}`}
              className="space-y-4 border-b border-hairline pb-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <CalendarPlus className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Nəzarət çağırışı</span>
                </h4>
                {appt.followUpStatus && (
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                      FOLLOW_UP_STATUS_META[appt.followUpStatus].toneClass
                    )}
                  >
                    {FOLLOW_UP_STATUS_META[appt.followUpStatus].label}
                  </span>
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
                    data-testid={`recall-preset-${preset.months}m-${appt.referenceCode}`}
                    onClick={() =>
                      onRecallDraftChange({
                        followUpDate: computeFollowUpPresetDate(preset.months),
                        followUpStatus: 'pending',
                      })
                    }
                    className="min-h-[34px] cursor-pointer rounded-xl border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary/40 hover:bg-primary-subtle hover:text-primary"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor={`recall-date-${appt.id}`}
                    className="block text-xs font-medium text-ink-muted"
                  >
                    Nəzarət tarixi
                  </label>
                  <Input
                    id={`recall-date-${appt.id}`}
                    type="date"
                    data-testid={`recall-date-input-${appt.referenceCode}`}
                    value={recallDraft.followUpDate}
                    onChange={(e) => onRecallDraftChange({ followUpDate: e.target.value })}
                    className="min-h-[40px] rounded-xl font-mono text-xs tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={`recall-reason-${appt.id}`}
                    className="block text-xs font-medium text-ink-muted"
                  >
                    Çağırış səbəbi
                  </label>
                  <NativeSelect
                    id={`recall-reason-${appt.id}`}
                    data-testid={`recall-reason-select-${appt.referenceCode}`}
                    value={recallDraft.followUpReason}
                    onChange={(e) => onRecallDraftChange({ followUpReason: e.target.value })}
                    className="min-h-[40px] rounded-xl py-1 text-xs"
                  >
                    {FOLLOW_UP_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['pending', 'contacted', 'booked'] as const).map((st) => {
                  const active = recallDraft.followUpStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={active}
                      data-testid={`recall-status-${st}-${appt.referenceCode}`}
                      onClick={() => onRecallDraftChange({ followUpStatus: st })}
                      className={cn(
                        'min-h-[34px] flex-1 cursor-pointer rounded-xl border px-2 text-xs transition-colors',
                        active
                          ? 'border-primary bg-primary-subtle font-semibold text-primary'
                          : 'border-hairline bg-canvas font-medium text-ink-secondary hover:border-border-strong'
                      )}
                    >
                      {FOLLOW_UP_STATUS_META[st].label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-primary">
                  {savedRecall ? 'Nəzarət çağırışı yadda saxlanıldı.' : ''}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={whatsappRecallUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid={`whatsapp-recall-${appt.referenceCode}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-3 text-xs font-medium text-primary transition-colors hover:border-primary/40 hover:bg-primary-subtle"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>WhatsApp dəvət</span>
                  </a>

                  <Button
                    type="button"
                    size="sm"
                    data-testid={`recall-save-${appt.referenceCode}`}
                    disabled={savingRecall}
                    onClick={onSaveRecall}
                    className="rounded-xl"
                  >
                    {savingRecall ? 'Yadda saxlanılır...' : 'Yadda saxla'}
                  </Button>
                </div>
              </div>
            </div>

            {/* Returning Patient History Timeline */}
            {isReturning && (
              <div data-testid={`visit-history-${appt.referenceCode}`} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <History className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Müraciət tarixçəsi</span>
                  </h4>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    {relatedVisits.length} qəbul
                  </span>
                </div>
                <ol className="space-y-2.5 border-l border-primary-border pl-4">
                  {relatedVisits.map((visit) => {
                    const vStatus = STATUS_STYLE[visit.status] ?? {
                      label: visit.status,
                      toneClass: 'studio-tone-neutral',
                      dotClass: 'studio-dot-neutral',
                    };
                    const isCurrent = visit.id === appt.id;
                    return (
                      <li
                        key={visit.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-medium text-ink tabular-nums">
                            {formatHumanDate(visit.preferredDate, 'az', {
                              includeYear: true,
                            })}
                          </span>
                          <span className="rounded-lg border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                            {visit.referenceCode}
                          </span>
                          <span className="text-xs text-ink-secondary">
                            {visit.consultationType === 'online' ? 'Onlayn' : visit.city}
                          </span>
                          {isCurrent && (
                            <span className="text-xs font-semibold text-primary">Cari</span>
                          )}
                        </div>
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[11px] font-medium',
                            vStatus.toneClass
                          )}
                        >
                          {vStatus.label}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="studio-dossier-fullscreen fixed inset-0 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="patient-drawer-title"
      data-testid="patient-dossier-drawer"
    >
      <div
        data-testid={`patient-dossier-${appt.referenceCode}`}
        className="flex h-full w-full flex-col overflow-hidden"
      >
        {/* Clean Full-Width Top Dossier Header Bar */}
        <header className="studio-dossier-header shrink-0 border-b px-3 py-2 sm:px-5 lg:px-6">
          <div className="flex min-h-[40px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {/* Left: Back Button + Patient Name + Quiet Booking Code */}
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                data-testid="patient-dossier-back"
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Təqvimə qayıt</span>
                <span className="sm:hidden">Geri</span>
              </button>

              <span className="hidden h-5 w-px bg-hairline sm:block" aria-hidden="true" />

              <div className="flex min-w-0 items-baseline gap-2.5">
                <h2
                  id="patient-drawer-title"
                  className="truncate font-serif text-lg font-medium tracking-tight text-ink sm:text-xl"
                >
                  {appt.patientName}
                </h2>
                <span className="hidden shrink-0 font-mono text-xs text-ink-muted sm:inline">
                  {appt.referenceCode}
                </span>
              </div>
            </div>

            {/* Right: Inline Status Controls + Full-Page Focus Link + Close */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div
                role="group"
                aria-label="Qəbul statusu"
                className="flex flex-wrap items-center gap-1"
              >
                {quickStatusActions.map((action) => {
                  const isCurrent = appt.status === action.value;
                  return (
                    <button
                      key={action.value}
                      type="button"
                      data-testid={`drawer-status-${action.value}-${appt.referenceCode}`}
                      disabled={updatingStatus || isCurrent}
                      onClick={() => onStatusChange(appt.id, action.value)}
                      className={cn(
                        'inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs transition-colors disabled:cursor-default',
                        isCurrent
                          ? cn(action.activeTone, 'font-semibold')
                          : 'border-hairline bg-canvas font-medium text-ink-secondary hover:border-primary/40 hover:text-primary'
                      )}
                    >
                      {isCurrent && <Check className="h-3 w-3" aria-hidden="true" />}
                      <span>{action.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="hidden h-5 w-px bg-hairline sm:block" aria-hidden="true" />

              <Link
                href={`/clinician/appointments/${appt.id}`}
                data-testid={`drawer-fullpage-link-${appt.referenceCode}`}
                title="Tam səhifədə aç"
                aria-label="Tam səhifədə aç"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary"
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={onClose}
                data-testid="patient-drawer-close"
                aria-label="Dosyeni bağla"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* Full-Height Body: Two-Column when Clinical Photos Exist, Centered Generous Single-Column Otherwise */}
        {hasPhotos ? (
          <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(380px,1fr)] lg:overflow-hidden">
            {/* Left Column: Expansive Clinical Photo Viewer (1x-3x Zoom, AI Overlays, Thumbnails) */}
            <div className="studio-dossier-photo-pane border-b border-hairline p-4 sm:p-6 lg:h-full lg:overflow-y-auto lg:border-b-0 lg:border-r">
              <div className="mx-auto max-w-3xl">
                <ClinicalPhotoInspector
                  attachments={imageAttachments}
                  focusRegions={appt.intake?.aiAssessment?.brief?.visualFocusRegions}
                  onOpenLightbox={(idx) => setLightboxIndex(idx)}
                />
              </div>
            </div>

            {/* Right Column: Structured Clinical Tabs, Metadata & Controls */}
            <div className="p-4 sm:p-6 lg:h-full lg:overflow-y-auto lg:px-7 lg:py-6">
              {renderStructuredBody()}
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto w-full max-w-4xl">{renderStructuredBody()}</div>
          </div>
        )}
      </div>

      {/* Clinical Image Lightbox (Elevated Above Full-Screen Dossier) */}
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

interface StandaloneIntakeDrawerProps {
  intake: InspectedIntake;
  intakeSchema: IntakeSchemaDefinition;
  clinicianDisclaimer: string;
  activeTab: StandaloneTab;
  onChangeTab: (tab: StandaloneTab) => void;
  onAssessmentUpdated: (intakeId: string, nextAssessment: InspectedAiAssessment) => void;
  onClose: () => void;
}

export function StandaloneIntakeDrawer({
  intake,
  intakeSchema,
  clinicianDisclaimer,
  activeTab,
  onChangeTab,
  onAssessmentUpdated,
  onClose,
}: StandaloneIntakeDrawerProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useDossierModalLifecycle(onClose, lightboxIndex !== null);

  const specialtyLabel = resolveSpecialtyLabelAz(intake.specialtySlug);
  const imageAttachments = (intake.attachments ?? []).filter(
    (a) => a.mimeType !== 'application/pdf'
  );
  const hasPhotos = imageAttachments.length > 0;

  const renderStandaloneContent = () => (
    <div className="space-y-5">
      <div className="studio-surface-soft flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-xs text-ink-secondary">
        <span className="font-medium text-ink">{specialtyLabel}</span>
        <span>·</span>
        <span className="tabular-nums">
          {formatHumanDate(intake.createdAt, 'az', { includeYear: true })}
        </span>
        {intake.patientPhone && (
          <>
            <span>·</span>
            <span className="font-mono tabular-nums">{intake.patientPhone}</span>
          </>
        )}
        {intake.referenceCodeProvided && (
          <>
            <span>·</span>
            <span className="font-mono text-ink-muted">{intake.referenceCodeProvided}</span>
          </>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Anamnez bölmələri"
        className="flex items-center gap-6 border-b border-hairline"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ai'}
          data-testid={`standalone-tab-ai-${intake.id}`}
          onClick={() => onChangeTab('ai')}
          className={cn(
            '-mb-px inline-flex min-h-[42px] cursor-pointer items-center border-b-2 text-sm transition-colors',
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
          data-testid={`standalone-tab-intake-${intake.id}`}
          onClick={() => onChangeTab('intake')}
          className={cn(
            '-mb-px inline-flex min-h-[42px] cursor-pointer items-center border-b-2 text-sm transition-colors',
            activeTab === 'intake'
              ? 'border-primary font-semibold text-primary'
              : 'border-transparent font-medium text-ink-secondary hover:text-ink'
          )}
        >
          Ön Anamnez
        </button>
      </div>

      <div key={activeTab} className="studio-view-enter">
        <IntakeDetailPanel
          intake={intake}
          schema={intakeSchema}
          clinicianDisclaimer={clinicianDisclaimer}
          view={activeTab}
          compact={hasPhotos}
          hidePhotos={hasPhotos}
          onAssessmentUpdated={onAssessmentUpdated}
        />
      </div>
    </div>
  );

  return (
    <div
      className="studio-dossier-fullscreen fixed inset-0 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="standalone-drawer-title"
      data-testid="standalone-intake-drawer"
    >
      <header className="studio-dossier-header shrink-0 border-b px-3 py-2 sm:px-5 lg:px-6">
        <div className="flex min-h-[40px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              data-testid="standalone-dossier-back"
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Təqvimə qayıt</span>
              <span className="sm:hidden">Geri</span>
            </button>

            <span className="hidden h-5 w-px bg-hairline sm:block" aria-hidden="true" />

            <h2
              id="standalone-drawer-title"
              className="truncate font-serif text-lg font-medium tracking-tight text-ink sm:text-xl"
            >
              {intake.patientName || 'Anonim pasiyent'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="standalone-drawer-close"
            aria-label="Bağla"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {hasPhotos ? (
        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(380px,1fr)] lg:overflow-hidden">
          <div className="studio-dossier-photo-pane border-b border-hairline p-4 sm:p-6 lg:h-full lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <div className="mx-auto max-w-3xl">
              <ClinicalPhotoInspector
                attachments={imageAttachments}
                focusRegions={intake.aiAssessment?.brief?.visualFocusRegions}
                onOpenLightbox={(idx) => setLightboxIndex(idx)}
              />
            </div>
          </div>
          <div className="p-4 sm:p-6 lg:h-full lg:overflow-y-auto lg:px-7 lg:py-6">
            {renderStandaloneContent()}
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto w-full max-w-4xl">{renderStandaloneContent()}</div>
        </div>
      )}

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
