'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Copy,
  FileCheck2,
  FileText,
  History,
  Inbox,
  List,
  Lock,
  MessageCircle,
  ShieldAlert,
  Sparkles,
  Star,
  Video,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type { ClinicianRole } from '@/lib/auth/clinician-session';
import { resolveSpecialtyLabelAz } from '@/lib/clinical/intake-labels';
import { formatHumanDate } from '@/lib/i18n/format-date';
import {
  computeFollowUpPresetDate,
  FOLLOW_UP_REASONS,
  isTomorrowInBaku,
  type BlockedDateItem,
  type CalendarRegionalVisitRef,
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
import { AftercareModal } from './aftercare-modal';
import { AppointmentsCalendarView } from './appointments-calendar-view';
import { IntakeDetailPanel } from './intake-detail-panel';

interface AppointmentsInboxTabProps {
  role: ClinicianRole;
  appointments: InspectedAppointment[];
  standaloneIntakes: InspectedIntake[];
  regionalSchedules?: CalendarRegionalVisitRef[];
  blockedDates?: BlockedDateItem[];
  intakeSchema: IntakeSchemaDefinition;
  clinicianDisclaimer: string;
  onStatusUpdated: (appointmentId: string, nextStatus: string) => void;
  onClinicianNoteUpdated: (appointmentId: string, nextNote: string | null) => void;
  onFollowUpUpdated: (
    appointmentId: string,
    next: {
      followUpDate: string | null;
      followUpReason: string | null;
      followUpStatus: FollowUpStatus | null;
    }
  ) => void;
  onAssessmentUpdated: (intakeId: string, nextAssessment: InspectedAiAssessment) => void;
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

const TIME_WINDOW_LABELS: Record<string, string> = {
  morning: 'Səhər · 09:00–11:30',
  midday: 'Günorta · 11:30–14:00',
  afternoon: 'Günortadan sonra · 14:00–16:00',
  any: 'İstənilən uyğun saat',
};

const FOLLOW_UP_STATUS_META: Record<
  FollowUpStatus,
  { label: string; variant: 'warning' | 'primary' | 'success' }
> = {
  pending: { label: 'Gözləyir', variant: 'warning' },
  contacted: { label: 'Xəbər verildi', variant: 'primary' },
  booked: { label: 'Qəbula yazıldı', variant: 'success' },
};

function getPublicOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://drparviz.az';
}

function buildWhatsappConfirmationUrl(appt: InspectedAppointment): string {
  const digits = appt.patientPhone.replace(/\D/g, '');
  const formattedDate = formatHumanDate(appt.preferredDate, 'az', { includeYear: true });
  const locationText =
    appt.consultationType === 'online'
      ? 'Format: Onlayn konsultasiya.'
      : `Qəbul məkanı: ${appt.city} — ${appt.locationName}.`;
  const text = `Salam ${appt.patientName}, Dr. Pərviz Dadaşovun klinikasına ${formattedDate} tarixli müraciətiniz ${appt.referenceCode} təsdiqləndi. ${locationText} Əlavə sualınız olarsa bu nömrəyə yaza bilərsiniz.`;
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
}

function buildWhatsappTomorrowReminderUrl(appt: InspectedAppointment): string {
  const digits = appt.patientPhone.replace(/\D/g, '');
  const formattedDate = formatHumanDate(appt.preferredDate, 'az', { includeYear: true });
  const statusUrl = `${getPublicOrigin()}/az/status?ref=${encodeURIComponent(appt.referenceCode)}`;
  const locationText =
    appt.consultationType === 'online'
      ? 'Onlayn konsultasiya'
      : `${appt.city} — ${appt.locationName}`;
  const text = `Salam ${appt.patientName}, sabah ${formattedDate} tarixində Dr. Pərviz Dadaşovun qəbulunu xatırladırıq. Məkan: ${locationText}. İştirakınızı bir toxunuşla təsdiqləmək üçün keçidə daxil olun: ${statusUrl}`;
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
}

function buildWhatsappRecallUrl(
  appt: InspectedAppointment,
  followUpDate: string,
  followUpReason: string
): string {
  const digits = appt.patientPhone.replace(/\D/g, '');
  const datePart = followUpDate
    ? `${formatHumanDate(followUpDate, 'az', { includeYear: true })} tarixinə yaxın`
    : 'yaxın günlərdə';
  const reasonPart = followUpReason || 'Nəzarət müayinəsi';
  const bookUrl = `${getPublicOrigin()}/az/book`;
  const text = `Salam ${appt.patientName}, Dr. Pərviz Dadaşovun klinikasından yazırıq. ${datePart} ${reasonPart.toLowerCase()} üçün nəzarət qəbuluna yazılmağınız tövsiyə olunur. Uyğun vaxtı seçmək üçün: ${bookUrl}`;
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
}

interface RecallDraft {
  followUpDate: string;
  followUpReason: string;
  followUpStatus: FollowUpStatus;
}

type InboxLens = 'all' | 'urgent' | 'tomorrow' | 'recall';
type DossierTab = 'ai' | 'notes';

export function AppointmentsInboxTab({
  role,
  appointments,
  standaloneIntakes,
  regionalSchedules = [],
  blockedDates = [],
  intakeSchema,
  clinicianDisclaimer,
  onStatusUpdated,
  onClinicianNoteUpdated,
  onFollowUpUpdated,
  onAssessmentUpdated,
}: AppointmentsInboxTabProps) {
  const isDoctor = role === 'doctor';
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [lensFilter, setLensFilter] = useState<InboxLens>('all');
  const [statusDropdown, setStatusDropdown] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dossierTabById, setDossierTabById] = useState<Record<string, DossierTab>>({});
  const [noteTransferredNoticeId, setNoteTransferredNoticeId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [recallDrafts, setRecallDrafts] = useState<Record<string, RecallDraft>>({});
  const [savingRecallId, setSavingRecallId] = useState<string | null>(null);
  const [savedRecallId, setSavedRecallId] = useState<string | null>(null);
  const [reviewInviteLoadingId, setReviewInviteLoadingId] = useState<string | null>(null);
  const [reviewInvitesByAppt, setReviewInvitesByAppt] = useState<
    Record<string, { publicPath: string; publicUrl: string; whatsappUrl: string }>
  >({});
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [aftercareTarget, setAftercareTarget] = useState<InspectedAppointment | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const visitsByPhoneHash = useMemo(() => {
    const map = new Map<string, InspectedAppointment[]>();
    for (const appt of appointments) {
      if (!appt.phoneHash) continue;
      const list = map.get(appt.phoneHash) ?? [];
      list.push(appt);
      map.set(appt.phoneHash, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        const dateCmp = b.preferredDate.localeCompare(a.preferredDate);
        return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
      });
    }
    return map;
  }, [appointments]);

  const kpis = useMemo(() => {
    const total = appointments.length;
    const pending = appointments.filter((a) => a.status === 'pending').length;
    const confirmed = appointments.filter((a) => a.status === 'confirmed').length;
    const tomorrowCount = appointments.filter(
      (a) =>
        (a.status === 'pending' || a.status === 'confirmed') && isTomorrowInBaku(a.preferredDate)
    ).length;
    const recallCount = appointments.filter((a) => a.followUpStatus === 'pending').length;
    const withIntake =
      appointments.filter((a) => a.intake !== null).length + standaloneIntakes.length;
    const urgentCount =
      appointments.filter((a) => (a.intake?.aiAssessment?.redFlagCount ?? 0) > 0).length +
      standaloneIntakes.filter((i) => (i.aiAssessment?.redFlagCount ?? 0) > 0).length;
    return { total, pending, confirmed, tomorrowCount, recallCount, withIntake, urgentCount };
  }, [appointments, standaloneIntakes]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = appointments.filter((appt) => {
      if (lensFilter === 'urgent') {
        if ((appt.intake?.aiAssessment?.redFlagCount ?? 0) === 0) return false;
      } else if (lensFilter === 'tomorrow') {
        if (
          (appt.status !== 'pending' && appt.status !== 'confirmed') ||
          !isTomorrowInBaku(appt.preferredDate)
        ) {
          return false;
        }
      } else if (lensFilter === 'recall') {
        if (appt.followUpStatus !== 'pending') return false;
      }
      if (statusDropdown !== 'all' && appt.status !== statusDropdown) {
        return false;
      }
      if (!q) return true;
      return (
        appt.referenceCode.toLowerCase().includes(q) ||
        appt.patientName.toLowerCase().includes(q) ||
        appt.patientPhone.toLowerCase().includes(q) ||
        appt.city.toLowerCase().includes(q)
      );
    });

    if (lensFilter === 'recall') {
      return [...list].sort((a, b) => {
        const aDate = a.followUpDate ?? '9999-12-31';
        const bDate = b.followUpDate ?? '9999-12-31';
        return aDate.localeCompare(bDate);
      });
    }
    return list;
  }, [appointments, lensFilter, statusDropdown, searchQuery]);

  const filteredStandaloneIntakes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return standaloneIntakes.filter((intake) => {
      if (lensFilter === 'urgent' && (intake.aiAssessment?.redFlagCount ?? 0) === 0) {
        return false;
      }
      if (!q) return true;
      return (
        (intake.patientName ?? '').toLowerCase().includes(q) ||
        (intake.patientPhone ?? '').toLowerCase().includes(q) ||
        (intake.referenceCodeProvided ?? '').toLowerCase().includes(q) ||
        resolveSpecialtyLabelAz(intake.specialtySlug).toLowerCase().includes(q) ||
        intake.specialtySlug.toLowerCase().includes(q)
      );
    });
  }, [standaloneIntakes, lensFilter, searchQuery]);

  const handleSelectLens = (nextLens: InboxLens) => {
    setLensFilter(nextLens);
    if (nextLens === 'all') {
      setStatusDropdown('all');
    }
  };

  const handleToggleExpand = (appt: InspectedAppointment) => {
    const isCurrentlyExpanded = expandedId === appt.id;
    if (isCurrentlyExpanded) {
      setExpandedId(null);
      return;
    }
    setExpandedId(appt.id);
    const hasIntake = isDoctor && Boolean(appt.intake);
    setDossierTabById((prev) => ({
      ...prev,
      [appt.id]: prev[appt.id] ?? (hasIntake ? 'ai' : 'notes'),
    }));
  };

  const handleAppendNoteFromAi = (appt: InspectedAppointment, snippet: string) => {
    const current = (noteDrafts[appt.id] ?? appt.clinicianNote ?? '').trim();
    const merged = current.length > 0 ? `${current}\n\n${snippet}` : snippet;
    setNoteDrafts((prev) => ({ ...prev, [appt.id]: merged }));
    if (savedNoteId === appt.id) setSavedNoteId(null);
    setNoteTransferredNoticeId(appt.id);
  };

  const handleStatusChange = async (appointmentId: string, nextStatus: string) => {
    setUpdatingId(appointmentId);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/clinician/appointments/${appointmentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setErrorBanner(json.message ?? 'Status yenilənə bilmədi.');
        return;
      }
      onStatusUpdated(appointmentId, nextStatus);
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveClinicianNote = async (appt: InspectedAppointment) => {
    const draft = noteDrafts[appt.id] ?? appt.clinicianNote ?? '';
    setSavingNoteId(appt.id);
    setSavedNoteId(null);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/clinician/appointments/${appt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clinicianNote: draft }),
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
      onClinicianNoteUpdated(appt.id, nextNote);
      setNoteDrafts((prev) => ({ ...prev, [appt.id]: nextNote ?? '' }));
      setSavedNoteId(appt.id);
      if (noteTransferredNoticeId === appt.id) setNoteTransferredNoticeId(null);
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const getRecallDraft = (appt: InspectedAppointment): RecallDraft =>
    recallDrafts[appt.id] ?? {
      followUpDate: appt.followUpDate ?? '',
      followUpReason: appt.followUpReason ?? FOLLOW_UP_REASONS[0],
      followUpStatus: appt.followUpStatus ?? 'pending',
    };

  const updateRecallDraft = (appt: InspectedAppointment, patch: Partial<RecallDraft>) => {
    const current = getRecallDraft(appt);
    setRecallDrafts((prev) => ({
      ...prev,
      [appt.id]: { ...current, ...patch },
    }));
    if (savedRecallId === appt.id) setSavedRecallId(null);
  };

  const handleSaveFollowUp = async (appt: InspectedAppointment) => {
    const draft = getRecallDraft(appt);
    setSavingRecallId(appt.id);
    setSavedRecallId(null);
    setErrorBanner(null);
    try {
      const hasDate = draft.followUpDate.trim().length === 10;
      const res = await fetch(`/api/clinician/appointments/${appt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followUpDate: hasDate ? draft.followUpDate.trim() : null,
          followUpReason: hasDate ? draft.followUpReason.trim() || FOLLOW_UP_REASONS[0] : null,
          followUpStatus: hasDate ? draft.followUpStatus : null,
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
      onFollowUpUpdated(appt.id, {
        followUpDate: json.data.followUpDate,
        followUpReason: json.data.followUpReason,
        followUpStatus: json.data.followUpStatus,
      });
      setRecallDrafts((prev) => ({
        ...prev,
        [appt.id]: {
          followUpDate: json.data!.followUpDate ?? '',
          followUpReason: json.data!.followUpReason ?? FOLLOW_UP_REASONS[0],
          followUpStatus: json.data!.followUpStatus ?? 'pending',
        },
      }));
      setSavedRecallId(appt.id);
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setSavingRecallId(null);
    }
  };

  const handleGenerateReviewInvite = async (appt: InspectedAppointment) => {
    setReviewInviteLoadingId(appt.id);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/clinician/appointments/${appt.id}/review-invite`, {
        method: 'POST',
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: { publicPath: string; publicUrl: string; whatsappUrl: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorBanner(json.message ?? 'Rəy dəvəti yaradıla bilmədi.');
        return;
      }
      setReviewInvitesByAppt((prev) => ({ ...prev, [appt.id]: json.data! }));
      setExpandedId(appt.id);
      try {
        await navigator.clipboard.writeText(json.data.publicUrl);
        setCopiedInviteId(appt.id);
        setTimeout(() => setCopiedInviteId((cur) => (cur === appt.id ? null : cur)), 2500);
      } catch {
        // Clipboard optional
      }
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setReviewInviteLoadingId(null);
    }
  };

  const kpiCards = [
    {
      label: 'Ümumi sorğular',
      value: kpis.total,
      meta: 'Aktiv qəbul növbəsi',
      valueClass: 'text-ink',
      icon: Inbox,
      iconTone: 'bg-surface-muted text-ink-secondary',
    },
    {
      label: 'Gözləmədə',
      value: kpis.pending,
      meta: 'Təsdiq gözləyir',
      valueClass: 'text-warning-fg',
      icon: Clock,
      iconTone: 'bg-warning-bg text-warning-fg',
    },
    {
      label: 'Təsdiqlənmiş',
      value: kpis.confirmed,
      meta: 'Cədvəldə təsdiqli',
      valueClass: 'text-primary',
      icon: CheckCircle2,
      iconTone: 'bg-primary-subtle text-primary',
    },
    ...(isDoctor
      ? [
          {
            label: 'Ön anamnezli',
            value: kpis.withIntake,
            meta: 'AI xülasəyə hazır',
            valueClass: 'text-success-fg',
            icon: FileCheck2,
            iconTone: 'bg-success-bg text-success-fg',
          },
        ]
      : []),
  ];

  const primaryLenses: Array<{ key: InboxLens; label: string }> = [
    { key: 'all', label: 'Hamısı' },
    ...(isDoctor ? [{ key: 'urgent' as const, label: 'Təcili diqqət' }] : []),
    { key: 'tomorrow', label: 'Sabahkı qəbullar' },
    { key: 'recall', label: 'Nəzarət çağırışı' },
  ];

  return (
    <div className="space-y-5">
      {/* Architectural KPI Summary Tiles */}
      <div
        className={
          isDoctor
            ? 'grid grid-cols-2 gap-3.5 lg:grid-cols-4'
            : 'grid grid-cols-1 gap-3.5 sm:grid-cols-3'
        }
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="group flex items-start justify-between gap-3 rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-border"
            >
              <div>
                <p className="text-xs font-medium text-ink-muted">{card.label}</p>
                <p
                  className={cn(
                    'mt-1.5 font-serif text-3xl font-medium leading-none tabular-nums',
                    card.valueClass
                  )}
                >
                  {card.value}
                </p>
                <p className="mt-1.5 text-[11px] text-ink-secondary">{card.meta}</p>
              </div>
              <div
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
                  card.iconTone
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Single-Row Unified Segmented Filter Bar + Status Dropdown + View Toggle + Search */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-2.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Segmented Primary Filter Pills */}
        <div
          role="group"
          aria-label="Əsas filtrlər"
          className="inline-flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] bg-canvas p-1"
        >
          {primaryLenses.map((item) => {
            const isUrgentPill = item.key === 'urgent';
            const isTomorrowPill = item.key === 'tomorrow';
            const isRecallPill = item.key === 'recall';
            const isActive = lensFilter === item.key;

            return (
              <button
                key={item.key}
                type="button"
                data-testid={`inbox-filter-${item.key}`}
                aria-pressed={isActive}
                onClick={() => handleSelectLens(item.key)}
                className={cn(
                  'inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-sm)] px-3 text-xs transition-colors',
                  isUrgentPill
                    ? isActive
                      ? 'bg-danger-bg font-semibold text-danger-fg ring-1 ring-danger-fg/30'
                      : 'font-medium text-danger-fg hover:bg-danger-bg/60'
                    : isActive
                      ? 'bg-surface-elevated font-semibold text-primary shadow-xs ring-1 ring-primary-border'
                      : 'font-medium text-ink-secondary hover:text-ink'
                )}
              >
                {isUrgentPill && <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />}
                {isTomorrowPill && <BellRing className="h-3.5 w-3.5" aria-hidden="true" />}
                {isRecallPill && <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{item.label}</span>
                {isUrgentPill && kpis.urgentCount > 0 && (
                  <span className="rounded-[var(--radius-sm)] bg-danger-fg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-on-primary tabular-nums">
                    {kpis.urgentCount}
                  </span>
                )}
                {isTomorrowPill && kpis.tomorrowCount > 0 && (
                  <span className="rounded-[var(--radius-sm)] bg-primary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-on-primary tabular-nums">
                    {kpis.tomorrowCount}
                  </span>
                )}
                {isRecallPill && kpis.recallCount > 0 && (
                  <span
                    data-testid="recall-filter-count"
                    className="rounded-[var(--radius-sm)] bg-primary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-on-primary tabular-nums"
                  >
                    {kpis.recallCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Controls: Compact Status Select + View Toggle + Search */}
        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
          <div className="w-36 shrink-0">
            <NativeSelect
              aria-label="Status filtri"
              data-testid="inbox-status-select"
              value={statusDropdown}
              onChange={(e) => setStatusDropdown(e.target.value)}
              className="min-h-[38px] py-1 text-xs"
            >
              <option value="all">Bütün statuslar</option>
              <option value="pending">Gözləmədə</option>
              <option value="confirmed">Təsdiqlənmiş</option>
              <option value="completed">Tamamlanmış</option>
              <option value="cancelled">Ləğv edilib</option>
            </NativeSelect>
          </div>

          <div
            role="group"
            aria-label="Görünüş seçimi"
            className="inline-flex shrink-0 rounded-[var(--radius-md)] border border-hairline bg-canvas p-0.5"
          >
            <button
              type="button"
              data-testid="appointments-view-list"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={
                viewMode === 'list'
                  ? 'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] bg-surface-elevated px-2.5 text-xs font-semibold text-primary shadow-xs'
                  : 'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium text-ink-secondary hover:text-ink'
              }
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Siyahı</span>
            </button>
            <button
              type="button"
              data-testid="appointments-view-calendar"
              aria-pressed={viewMode === 'calendar'}
              onClick={() => setViewMode('calendar')}
              className={
                viewMode === 'calendar'
                  ? 'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] bg-surface-elevated px-2.5 text-xs font-semibold text-primary shadow-xs'
                  : 'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium text-ink-secondary hover:text-ink'
              }
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Təqvim</span>
            </button>
          </div>

          <div className="min-w-[180px] flex-1 sm:w-52 sm:flex-none xl:w-60">
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Kod, ad, telefon və ya şəhər..."
              aria-label="Qəbullar üzrə axtarış"
              className="min-h-[38px] text-xs"
            />
          </div>
        </div>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
        >
          {errorBanner}
        </div>
      )}

      {viewMode === 'calendar' ? (
        <AppointmentsCalendarView
          appointments={filteredAppointments}
          regionalVisits={regionalSchedules}
          blockedDates={blockedDates}
          onSelectAppointment={(appt) => {
            setViewMode('list');
            setLensFilter('all');
            setStatusDropdown('all');
            setSearchQuery('');
            setExpandedId(appt.id);
            setDossierTabById((prev) => ({
              ...prev,
              [appt.id]: isDoctor && Boolean(appt.intake) ? 'ai' : 'notes',
            }));
          }}
        />
      ) : (
        /* Appointments Queue List */
        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated">
          {filteredAppointments.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-secondary">
              Seçilmiş filtr üzrə qəbul müraciəti tapılmadı.
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {filteredAppointments.map((appt) => {
                const statusMeta = STATUS_META[appt.status] ?? {
                  label: appt.status,
                  variant: 'neutral' as const,
                };
                const isExpanded = expandedId === appt.id;
                const relatedVisits = appt.phoneHash
                  ? (visitsByPhoneHash.get(appt.phoneHash) ?? [])
                  : [];
                const isReturning = relatedVisits.length >= 2;
                const hasIntake = isDoctor && Boolean(appt.intake);
                const activeDossierTab: DossierTab = hasIntake
                  ? (dossierTabById[appt.id] ?? 'ai')
                  : 'notes';
                const isTomorrow =
                  (appt.status === 'pending' || appt.status === 'confirmed') &&
                  isTomorrowInBaku(appt.preferredDate);
                const redFlags = isDoctor ? (appt.intake?.aiAssessment?.redFlagCount ?? 0) : 0;
                const allAttachments = isDoctor ? (appt.intake?.attachments ?? []) : [];
                const photoCount = allAttachments.filter(
                  (a) => a.mimeType !== 'application/pdf'
                ).length;
                const pdfCount = allAttachments.filter(
                  (a) => a.mimeType === 'application/pdf'
                ).length;
                const noteDraft = noteDrafts[appt.id] ?? appt.clinicianNote ?? '';
                const recallDraft = getRecallDraft(appt);

                return (
                  <div
                    key={appt.id}
                    data-testid={`appointment-row-${appt.referenceCode}`}
                    className={cn(isExpanded && 'bg-canvas/70')}
                  >
                    <div
                      onClick={() => handleToggleExpand(appt)}
                      className={cn(
                        'flex cursor-pointer flex-col justify-between gap-4 px-5 py-4 transition-colors lg:flex-row lg:items-center',
                        isExpanded ? 'bg-primary-subtle/25' : 'hover:bg-canvas/80'
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                            {appt.referenceCode}
                          </span>
                          <span className="font-semibold text-ink">{appt.patientName}</span>
                          <span className="font-mono text-xs text-ink-muted tabular-nums">
                            {appt.patientPhone}
                          </span>
                          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                          {appt.patientConfirmedAt && (
                            <Badge
                              variant="success"
                              data-testid={`attendance-confirmed-badge-${appt.referenceCode}`}
                            >
                              <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                              İştirak təsdiqləndi
                            </Badge>
                          )}
                          {appt.followUpDate && appt.followUpStatus === 'pending' && (
                            <Badge
                              variant="primary"
                              data-testid={`recall-badge-${appt.referenceCode}`}
                            >
                              <CalendarPlus className="mr-1 h-3 w-3" aria-hidden="true" />
                              Nəzarət ·{' '}
                              {formatHumanDate(appt.followUpDate, 'az', { includeYear: true })}
                            </Badge>
                          )}
                          {isReturning && (
                            <Badge
                              variant="primary"
                              data-testid={`returning-patient-badge-${appt.referenceCode}`}
                            >
                              <History className="mr-1 h-3 w-3" aria-hidden="true" />
                              Təkrar pasiyent
                            </Badge>
                          )}
                          {appt.consultationType === 'online' && (
                            <Badge
                              variant="primary"
                              data-testid={`online-badge-${appt.referenceCode}`}
                            >
                              <Video className="mr-1 h-3 w-3" aria-hidden="true" />
                              Onlayn konsultasiya
                            </Badge>
                          )}
                          {appt.patientRequestType === 'reschedule' && (
                            <Badge
                              variant="warning"
                              data-testid={`change-request-badge-${appt.referenceCode}`}
                            >
                              <CalendarClock className="mr-1 h-3 w-3" aria-hidden="true" />
                              Tarix dəyişikliyi istəyi
                              {appt.patientRequestedDate
                                ? ` · ${formatHumanDate(appt.patientRequestedDate, 'az', { includeYear: true })}`
                                : ''}
                            </Badge>
                          )}
                          {appt.patientRequestType === 'cancel' && (
                            <Badge
                              variant="danger"
                              data-testid={`change-request-badge-${appt.referenceCode}`}
                            >
                              Ləğv etmə istəyi
                            </Badge>
                          )}
                          {hasIntake && (
                            <Badge variant={redFlags > 0 ? 'danger' : 'primary'}>
                              <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
                              {redFlags > 0 ? `AI xülasə · ${redFlags} diqqət` : 'AI xülasə hazır'}
                            </Badge>
                          )}
                          {photoCount > 0 && (
                            <Badge
                              variant="neutral"
                              data-testid={`photo-badge-${appt.referenceCode}`}
                            >
                              <Camera className="mr-1 h-3 w-3 text-primary" aria-hidden="true" />
                              {photoCount} foto
                            </Badge>
                          )}
                          {pdfCount > 0 && (
                            <Badge
                              variant="neutral"
                              data-testid={`pdf-badge-${appt.referenceCode}`}
                            >
                              <FileText className="mr-1 h-3 w-3 text-primary" aria-hidden="true" />
                              {pdfCount} PDF
                            </Badge>
                          )}
                        </div>

                        <p className="text-sm text-ink-secondary">
                          <span className="font-medium text-ink">
                            {appt.consultationType === 'online' ? 'Onlayn konsultasiya' : appt.city}
                          </span>
                          {appt.consultationType !== 'online' && (
                            <>
                              {' · '}
                              {appt.locationName}
                            </>
                          )}
                          {' · '}
                          <span className="tabular-nums">
                            {formatHumanDate(appt.preferredDate, 'az', { includeYear: true })}
                          </span>
                          {' · '}
                          {TIME_WINDOW_LABELS[appt.preferredTimeWindow] ?? appt.preferredTimeWindow}
                          {' · '}
                          <span className="text-ink-muted">
                            {appt.specialtyTitle ?? 'Ümumi dermatoloji qəbul'}
                          </span>
                        </p>
                        {appt.patientRequestNote && (
                          <p className="text-xs text-ink-secondary">
                            <span className="font-medium text-ink">Pasiyent qeydi:</span>{' '}
                            {appt.patientRequestNote}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
                        {isTomorrow && (
                          <a
                            href={buildWhatsappTomorrowReminderUrl(appt)}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`whatsapp-tomorrow-reminder-${appt.referenceCode}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-md)] border border-primary bg-primary-subtle px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-border/40"
                          >
                            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Sabah xatırlatma</span>
                          </a>
                        )}

                        <a
                          href={buildWhatsappConfirmationUrl(appt)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-md)] border border-border-strong bg-surface-elevated px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>WhatsApp təsdiq</span>
                        </a>

                        {appt.status === 'confirmed' && (
                          <a
                            href={buildGoogleCalendarTemplateUrl({
                              referenceCode: appt.referenceCode,
                              preferredDate: appt.preferredDate,
                              preferredTimeWindow: appt.preferredTimeWindow as
                                'morning' | 'midday' | 'afternoon' | 'any',
                              consultationType: appt.consultationType as
                                'in_clinic' | 'regional' | 'online',
                              locationName: appt.locationName,
                              city: appt.city,
                              specialtyTitle: appt.specialtyTitle,
                              patientName: appt.patientName,
                              locale: 'az',
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`google-calendar-btn-${appt.referenceCode}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-md)] border border-border-strong bg-surface-elevated px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Google Təqvimə əlavə et</span>
                          </a>
                        )}

                        {(appt.status === 'confirmed' || appt.status === 'completed') && (
                          <button
                            type="button"
                            data-testid={`review-invite-btn-${appt.referenceCode}`}
                            disabled={reviewInviteLoadingId === appt.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleGenerateReviewInvite(appt);
                            }}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-md)] border border-border-strong bg-surface-elevated px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary disabled:opacity-60"
                          >
                            <Star className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {reviewInviteLoadingId === appt.id ? 'Hazırlanır...' : 'Rəy dəvəti'}
                            </span>
                          </button>
                        )}

                        <div className="w-36 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <NativeSelect
                            aria-label={`${appt.referenceCode} statusu`}
                            value={appt.status}
                            disabled={updatingId === appt.id}
                            onChange={(e) => handleStatusChange(appt.id, e.target.value)}
                            className="min-h-[38px] py-1 text-xs"
                          >
                            <option value="pending">Gözləmədə</option>
                            <option value="confirmed">Təsdiqlənmiş</option>
                            <option value="completed">Tamamlanmış</option>
                            <option value="cancelled">Ləğv edilib</option>
                          </NativeSelect>
                        </div>

                        <button
                          type="button"
                          data-testid={`expand-appointment-${appt.referenceCode}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleExpand(appt);
                          }}
                          aria-expanded={isExpanded}
                          className={cn(
                            'inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-md)] border px-3 text-xs font-semibold transition-colors',
                            isExpanded
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-primary/35 bg-primary-subtle text-primary hover:bg-primary-border/40'
                          )}
                        >
                          <span>
                            {hasIntake
                              ? 'Anamnez və AI'
                              : isDoctor
                                ? 'Qeyd və nəzarət'
                                : 'Nəzarət çağırışı'}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Focused Clinical Dossier Panel */}
                    {isExpanded && (
                      <div
                        data-testid={`patient-dossier-${appt.referenceCode}`}
                        className="clinical-popover-enter border-t border-primary-border/70 bg-surface-subtle/75"
                      >
                        {/* Dossier Executive Bar & Focus Tab Switcher */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-canvas px-5 py-3">
                          <div className="flex flex-wrap items-center gap-3">
                            {hasIntake ? (
                              <div
                                role="tablist"
                                aria-label="Pasiyent dosyesi bölmələri"
                                className="inline-flex rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-0.5"
                              >
                                <button
                                  type="button"
                                  role="tab"
                                  aria-selected={activeDossierTab === 'ai'}
                                  data-testid={`dossier-tab-ai-${appt.referenceCode}`}
                                  onClick={() =>
                                    setDossierTabById((prev) => ({ ...prev, [appt.id]: 'ai' }))
                                  }
                                  className={cn(
                                    'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-colors',
                                    activeDossierTab === 'ai'
                                      ? 'bg-surface-elevated text-primary shadow-xs'
                                      : 'text-ink-secondary hover:text-ink'
                                  )}
                                >
                                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>AI & Ön Müayinə</span>
                                </button>
                                <button
                                  type="button"
                                  role="tab"
                                  aria-selected={activeDossierTab === 'notes'}
                                  data-testid={`dossier-tab-notes-${appt.referenceCode}`}
                                  onClick={() =>
                                    setDossierTabById((prev) => ({ ...prev, [appt.id]: 'notes' }))
                                  }
                                  className={cn(
                                    'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-colors',
                                    activeDossierTab === 'notes'
                                      ? 'bg-surface-elevated text-primary shadow-xs'
                                      : 'text-ink-secondary hover:text-ink'
                                  )}
                                >
                                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Həkim qeydi və nəzarət</span>
                                  {noteTransferredNoticeId === appt.id && (
                                    <span
                                      aria-hidden="true"
                                      className="h-2 w-2 rounded-full bg-success-fg"
                                    />
                                  )}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs font-semibold text-ink">
                                {isDoctor
                                  ? 'Həkim qeydi, tarixçə və nəzarət paneli'
                                  : 'Nəzarət çağırışı və müraciət tarixçəsi'}
                              </span>
                            )}

                            {noteTransferredNoticeId === appt.id && activeDossierTab === 'ai' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDossierTabById((prev) => ({ ...prev, [appt.id]: 'notes' }))
                                }
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-success-fg/25 bg-success-bg px-2.5 py-1 text-xs font-medium text-success-fg transition-colors hover:opacity-90"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Qeydə köçürüldü — Bax və yadda saxla</span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            aria-label="Dosyeni bağla"
                            onClick={() => setExpandedId(null)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="space-y-4 p-5">
                          {/* Review Invite Ready Banner (visible on any tab) */}
                          {reviewInvitesByAppt[appt.id] && (
                            <div
                              data-testid={`review-invite-ready-${appt.referenceCode}`}
                              data-public-path={reviewInvitesByAppt[appt.id]!.publicPath}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/60 px-4 py-3"
                            >
                              <div className="space-y-0.5">
                                <p className="text-xs font-semibold text-primary">
                                  Rəy dəvəti hazırdır
                                </p>
                                <p className="text-xs text-ink-secondary">
                                  Pasiyentə WhatsApp vasitəsilə göndərin və ya keçidi paylaşın.
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <a
                                  href={reviewInvitesByAppt[appt.id]!.whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-testid={`review-invite-whatsapp-${appt.referenceCode}`}
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-md)] bg-primary px-3 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>WhatsApp ilə göndər</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(
                                        reviewInvitesByAppt[appt.id]!.publicUrl
                                      );
                                      setCopiedInviteId(appt.id);
                                      setTimeout(
                                        () => setCopiedInviteId((c) => (c === appt.id ? null : c)),
                                        2000
                                      );
                                    } catch {
                                      // Ignore clipboard errors
                                    }
                                  }}
                                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-surface-elevated px-3 text-xs font-medium text-ink transition-colors hover:border-primary"
                                >
                                  {copiedInviteId === appt.id ? (
                                    <>
                                      <Check
                                        className="h-3.5 w-3.5 text-success-fg"
                                        aria-hidden="true"
                                      />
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

                          {/* TAB 1: Visual AI & Pre-Visit Clinical Cockpit */}
                          {hasIntake && appt.intake && activeDossierTab === 'ai' && (
                            <IntakeDetailPanel
                              intake={appt.intake}
                              schema={intakeSchema}
                              clinicianDisclaimer={clinicianDisclaimer}
                              onAssessmentUpdated={onAssessmentUpdated}
                              onAppendToClinicianNote={(snippet) =>
                                handleAppendNoteFromAi(appt, snippet)
                              }
                            />
                          )}

                          {/* TAB 2: Doctor Private Note, Aftercare, History & Follow-Up Recall (2-Column Focused Grid) */}
                          {activeDossierTab === 'notes' && (
                            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                              {/* Left Column: Private Note + Visit History */}
                              <div className="space-y-4 lg:col-span-7">
                                {isDoctor && (
                                  <div
                                    data-testid={`clinician-note-panel-${appt.referenceCode}`}
                                    className="rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-4"
                                  >
                                    <div className="mb-2.5 flex items-center justify-between gap-2">
                                      <label
                                        htmlFor={`clinician-note-${appt.id}`}
                                        className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                                      >
                                        <Lock
                                          className="h-3.5 w-3.5 text-primary"
                                          aria-hidden="true"
                                        />
                                        <span>Şəxsi həkim qeydi</span>
                                      </label>
                                      <span className="text-[11px] text-ink-muted">
                                        Yalnız həkim üçün məxfi saxlanılır
                                      </span>
                                    </div>
                                    <Textarea
                                      id={`clinician-note-${appt.id}`}
                                      data-testid={`clinician-note-input-${appt.referenceCode}`}
                                      rows={4}
                                      value={noteDraft}
                                      onChange={(e) => {
                                        setNoteDrafts((prev) => ({
                                          ...prev,
                                          [appt.id]: e.target.value,
                                        }));
                                        if (savedNoteId === appt.id) setSavedNoteId(null);
                                      }}
                                      placeholder="Müayinə sonrası müşahidə, müalicə planı və ya nəzarət tarixi qeydi..."
                                      className="text-sm"
                                    />
                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                      <span className="text-xs text-success-fg">
                                        {savedNoteId === appt.id
                                          ? 'Həkim qeydi yadda saxlanıldı.'
                                          : ''}
                                      </span>
                                      <Button
                                        type="button"
                                        size="sm"
                                        data-testid={`clinician-note-save-${appt.referenceCode}`}
                                        disabled={savingNoteId === appt.id}
                                        onClick={() => handleSaveClinicianNote(appt)}
                                      >
                                        {savingNoteId === appt.id
                                          ? 'Yadda saxlanılır...'
                                          : 'Qeydi yadda saxla'}
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                {isReturning && (
                                  <div
                                    data-testid={`visit-history-${appt.referenceCode}`}
                                    className="rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-4"
                                  >
                                    <div className="mb-3 flex items-center justify-between gap-2">
                                      <h4 className="flex items-center gap-2 text-xs font-semibold text-ink">
                                        <History
                                          className="h-3.5 w-3.5 text-primary"
                                          aria-hidden="true"
                                        />
                                        <span>Müraciət tarixçəsi</span>
                                      </h4>
                                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                                        {relatedVisits.length} qəbul
                                      </span>
                                    </div>
                                    <ol className="space-y-2 border-l border-primary-border pl-3.5">
                                      {relatedVisits.map((visit) => {
                                        const visitStatus = STATUS_META[visit.status] ?? {
                                          label: visit.status,
                                          variant: 'neutral' as const,
                                        };
                                        const isCurrent = visit.id === appt.id;
                                        return (
                                          <li
                                            key={visit.id}
                                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                                          >
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="font-mono font-medium text-ink tabular-nums">
                                                {formatHumanDate(visit.preferredDate, 'az', {
                                                  includeYear: true,
                                                })}
                                              </span>
                                              <span className="rounded-[var(--radius-sm)] border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                                                {visit.referenceCode}
                                              </span>
                                              <span className="text-ink-secondary">
                                                {visit.consultationType === 'online'
                                                  ? 'Onlayn konsultasiya'
                                                  : visit.city}
                                                {visit.specialtyTitle
                                                  ? ` · ${visit.specialtyTitle}`
                                                  : ''}
                                              </span>
                                              {isCurrent && (
                                                <span className="text-[11px] font-semibold text-primary">
                                                  Cari müraciət
                                                </span>
                                              )}
                                            </div>
                                            <Badge variant={visitStatus.variant}>
                                              {visitStatus.label}
                                            </Badge>
                                          </li>
                                        );
                                      })}
                                    </ol>
                                  </div>
                                )}
                              </div>

                              {/* Right Column: Follow-Up Recall + Aftercare Sheet */}
                              <div className="space-y-4 lg:col-span-5">
                                <div
                                  data-testid={`recall-panel-${appt.referenceCode}`}
                                  className="rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-4"
                                >
                                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                                      <CalendarPlus
                                        className="h-3.5 w-3.5 text-primary"
                                        aria-hidden="true"
                                      />
                                      <span>Nəzarət çağırışı</span>
                                    </h4>
                                    {appt.followUpStatus && (
                                      <Badge
                                        variant={FOLLOW_UP_STATUS_META[appt.followUpStatus].variant}
                                      >
                                        {FOLLOW_UP_STATUS_META[appt.followUpStatus].label}
                                      </Badge>
                                    )}
                                  </div>

                                  <div className="mb-3 flex flex-wrap gap-1.5">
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
                                          updateRecallDraft(appt, {
                                            followUpDate: computeFollowUpPresetDate(preset.months),
                                            followUpStatus: 'pending',
                                          })
                                        }
                                        className="min-h-[32px] cursor-pointer rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
                                      >
                                        {preset.label}
                                      </button>
                                    ))}
                                  </div>

                                  <div className="space-y-3">
                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                      <div className="space-y-1">
                                        <label
                                          htmlFor={`recall-date-${appt.id}`}
                                          className="block text-[11px] font-medium text-ink-muted"
                                        >
                                          Nəzarət tarixi
                                        </label>
                                        <Input
                                          id={`recall-date-${appt.id}`}
                                          type="date"
                                          data-testid={`recall-date-input-${appt.referenceCode}`}
                                          value={recallDraft.followUpDate}
                                          onChange={(e) =>
                                            updateRecallDraft(appt, {
                                              followUpDate: e.target.value,
                                            })
                                          }
                                          className="min-h-[38px] font-mono text-xs tabular-nums"
                                        />
                                      </div>

                                      <div className="space-y-1">
                                        <label
                                          htmlFor={`recall-reason-${appt.id}`}
                                          className="block text-[11px] font-medium text-ink-muted"
                                        >
                                          Çağırış səbəbi
                                        </label>
                                        <NativeSelect
                                          id={`recall-reason-${appt.id}`}
                                          data-testid={`recall-reason-select-${appt.referenceCode}`}
                                          value={recallDraft.followUpReason}
                                          onChange={(e) =>
                                            updateRecallDraft(appt, {
                                              followUpReason: e.target.value,
                                            })
                                          }
                                          className="min-h-[38px] py-1 text-xs"
                                        >
                                          {FOLLOW_UP_REASONS.map((reason) => (
                                            <option key={reason} value={reason}>
                                              {reason}
                                            </option>
                                          ))}
                                        </NativeSelect>
                                      </div>
                                    </div>

                                    <div className="space-y-1">
                                      <span className="block text-[11px] font-medium text-ink-muted">
                                        Vəziyyət
                                      </span>
                                      <div className="flex flex-wrap gap-1">
                                        {(['pending', 'contacted', 'booked'] as const).map((st) => {
                                          const active = recallDraft.followUpStatus === st;
                                          return (
                                            <button
                                              key={st}
                                              type="button"
                                              aria-pressed={active}
                                              data-testid={`recall-status-${st}-${appt.referenceCode}`}
                                              onClick={() =>
                                                updateRecallDraft(appt, { followUpStatus: st })
                                              }
                                              className={
                                                active
                                                  ? 'min-h-[34px] flex-1 cursor-pointer rounded-[var(--radius-sm)] border border-primary bg-primary-subtle px-2 text-[11px] font-semibold text-primary'
                                                  : 'min-h-[34px] flex-1 cursor-pointer rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2 text-[11px] font-medium text-ink-secondary hover:border-border-strong'
                                              }
                                            >
                                              {FOLLOW_UP_STATUS_META[st].label}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs text-success-fg">
                                      {savedRecallId === appt.id
                                        ? 'Nəzarət çağırışı yadda saxlanıldı.'
                                        : ''}
                                    </span>

                                    <div className="flex flex-wrap items-center gap-2">
                                      <a
                                        href={buildWhatsappRecallUrl(
                                          appt,
                                          recallDraft.followUpDate,
                                          recallDraft.followUpReason
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        data-testid={`whatsapp-recall-${appt.referenceCode}`}
                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-2.5 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
                                      >
                                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>WhatsApp dəvət</span>
                                      </a>

                                      <Button
                                        type="button"
                                        size="sm"
                                        data-testid={`recall-save-${appt.referenceCode}`}
                                        disabled={savingRecallId === appt.id}
                                        onClick={() => handleSaveFollowUp(appt)}
                                      >
                                        {savingRecallId === appt.id
                                          ? 'Yadda saxlanılır...'
                                          : 'Yadda saxla'}
                                      </Button>
                                    </div>
                                  </div>
                                </div>

                                {isDoctor && (
                                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated p-4">
                                    <div className="space-y-0.5">
                                      <p className="text-xs font-semibold text-ink">
                                        Baxım təlimatı
                                      </p>
                                      <p className="text-xs text-ink-secondary">
                                        Müayinə sonrası qulluq planı hazırlayın və ya paylaşın.
                                      </p>
                                    </div>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="secondary"
                                      data-testid={`open-aftercare-${appt.referenceCode}`}
                                      onClick={() => setAftercareTarget(appt)}
                                    >
                                      <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Baxım təlimatı</span>
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Standalone Intakes Section */}
      {isDoctor && filteredStandaloneIntakes.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-serif text-xl font-medium text-ink">
            Müstəqil ön anamnez müraciətləri ·{' '}
            <span className="font-mono text-base text-ink-secondary tabular-nums">
              {filteredStandaloneIntakes.length}
            </span>
          </h3>
          <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated">
            {filteredStandaloneIntakes.map((intake) => {
              const isExpanded = expandedId === intake.id;
              const redFlags = intake.aiAssessment?.redFlagCount ?? 0;
              const allAtts = intake.attachments ?? [];
              const photoCount = allAtts.filter((a) => a.mimeType !== 'application/pdf').length;
              const pdfCount = allAtts.filter((a) => a.mimeType === 'application/pdf').length;
              const specialtyLabel = resolveSpecialtyLabelAz(intake.specialtySlug);

              return (
                <div key={intake.id} data-testid={`standalone-intake-row-${intake.id}`}>
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : intake.id)}
                    className={cn(
                      'flex cursor-pointer flex-col justify-between gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center',
                      isExpanded ? 'bg-primary-subtle/25' : 'hover:bg-canvas/80'
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">
                          {intake.patientName ?? 'Adsız qeyd'}
                        </span>
                        {intake.patientPhone && (
                          <span className="font-mono text-xs text-ink-muted tabular-nums">
                            {intake.patientPhone}
                          </span>
                        )}
                        {intake.referenceCodeProvided && (
                          <span className="rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2 py-0.5 font-mono text-xs text-ink-secondary">
                            {intake.referenceCodeProvided}
                          </span>
                        )}
                        {photoCount > 0 && (
                          <Badge
                            variant="neutral"
                            data-testid={`standalone-photo-badge-${intake.id}`}
                          >
                            <Camera className="mr-1 h-3 w-3 text-primary" aria-hidden="true" />
                            {photoCount} foto
                          </Badge>
                        )}
                        {pdfCount > 0 && (
                          <Badge
                            variant="neutral"
                            data-testid={`standalone-pdf-badge-${intake.id}`}
                          >
                            <FileText className="mr-1 h-3 w-3 text-primary" aria-hidden="true" />
                            {pdfCount} PDF
                          </Badge>
                        )}
                        {redFlags > 0 && <Badge variant="danger">{redFlags} xəbərdarlıq</Badge>}
                      </div>
                      <p className="text-xs text-ink-muted">
                        İxtisas:{' '}
                        <span className="font-medium text-ink-secondary">{specialtyLabel}</span> ·{' '}
                        {formatHumanDate(intake.createdAt, 'az', { includeYear: true })}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedId(isExpanded ? null : intake.id);
                      }}
                      aria-expanded={isExpanded}
                      className={cn(
                        'inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-xs font-semibold transition-colors',
                        isExpanded
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-primary/35 bg-primary-subtle text-primary hover:bg-primary-border/40'
                      )}
                    >
                      <span>Anamnez və AI</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="clinical-popover-enter border-t border-primary-border/70 bg-surface-subtle/75 p-5">
                      <IntakeDetailPanel
                        intake={intake}
                        schema={intakeSchema}
                        clinicianDisclaimer={clinicianDisclaimer}
                        onAssessmentUpdated={onAssessmentUpdated}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {aftercareTarget && (
        <AftercareModal
          appointmentId={aftercareTarget.id}
          referenceCode={aftercareTarget.referenceCode}
          patientName={aftercareTarget.patientName}
          onClose={() => setAftercareTarget(null)}
        />
      )}
    </div>
  );
}
