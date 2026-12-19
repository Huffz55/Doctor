'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CalendarDays,
  CalendarPlus,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  List,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Video,
} from 'lucide-react';
import type { ClinicianRole } from '@/lib/auth/clinician-session';
import { resolveSpecialtyLabelAz } from '@/lib/clinical/intake-labels';
import { formatHumanDate } from '@/lib/i18n/format-date';
import {
  AZ_MONTH_NAMES,
  FOLLOW_UP_REASONS,
  getBakuIsoDate,
  isTomorrowInBaku,
  type BlockedDateItem,
  type CalendarRegionalVisitRef,
  type FollowUpStatus,
} from '@/lib/scheduling/clinic-dates';
import { cn } from '@/lib/utils';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type {
  InspectedAiAssessment,
  InspectedAppointment,
  InspectedIntake,
} from '../../../scripts/lib/clinic-ops';
import { AftercareModal } from './aftercare-modal';
import { AppointmentsCalendarView } from './appointments-calendar-view';
import {
  PatientDossierDrawer,
  StandaloneIntakeDrawer,
  type DossierTab,
  type RecallDraft,
  type StandaloneTab,
} from './patient-dossier-drawer';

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

const STATUS_DOT_AND_LABEL: Record<string, { label: string; dotClass: string }> = {
  pending: { label: 'Gözləmədə', dotClass: 'studio-dot-pending' },
  confirmed: { label: 'Təsdiqlənmiş', dotClass: 'studio-dot-confirmed' },
  completed: { label: 'Tamamlanmış', dotClass: 'studio-dot-completed' },
  cancelled: { label: 'Ləğv edilib', dotClass: 'studio-dot-cancelled' },
  rescheduled: { label: 'Dəyişdirilib', dotClass: 'studio-dot-neutral' },
  no_show: { label: 'Gəlməyib', dotClass: 'studio-dot-neutral' },
};

const TIME_WINDOW_SHORT: Record<string, string> = {
  morning: '09:00–11:30',
  midday: '11:30–14:00',
  afternoon: '14:00–16:00',
  any: 'İstənilən saat',
};

function getPublicOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://drparviz.az';
}

function parseYearMonth(isoDate: string): { year: number; month: number } {
  const parts = isoDate.split('-');
  return {
    year: Number(parts[0]) || 2026,
    month: Number(parts[1]) || 1,
  };
}

function resolveInitialFocusDate(
  appointments: readonly InspectedAppointment[],
  todayIso: string
): string {
  const currentYm = todayIso.slice(0, 7);
  const hasInCurrentMonth = appointments.some((a) => a.preferredDate.slice(0, 7) === currentYm);
  if (hasInCurrentMonth) {
    return todayIso;
  }

  const upcoming = appointments
    .map((a) => a.preferredDate.slice(0, 10))
    .filter((d) => d >= todayIso)
    .sort((a, b) => a.localeCompare(b));
  if (upcoming[0]) {
    return upcoming[0];
  }

  const latest = appointments
    .map((a) => a.preferredDate.slice(0, 10))
    .sort((a, b) => b.localeCompare(a));
  return latest[0] ?? todayIso;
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

type StatusTab = 'all' | 'pending' | 'confirmed' | 'completed';
type InboxLens = 'all' | 'urgent' | 'tomorrow' | 'recall';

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
  const todayIso = useMemo(() => getBakuIsoDate(), []);
  const initialYm = useMemo(
    () => parseYearMonth(resolveInitialFocusDate(appointments, todayIso)),
    // Initialize once on first dataset load so manual month navigation is preserved
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayIso]
  );

  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [viewYear, setViewYear] = useState(initialYm.year);
  const [viewMonth, setViewMonth] = useState(initialYm.month);
  const [statusFilter, setStatusFilter] = useState<StatusTab>('all');
  const [lensFilter, setLensFilter] = useState<InboxLens>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);

  const [activeAppointmentId, setActiveAppointmentId] = useState<string | null>(null);
  const [activeStandaloneId, setActiveStandaloneId] = useState<string | null>(null);
  const [dossierTabById, setDossierTabById] = useState<Record<string, DossierTab>>({});
  const [standaloneTabById, setStandaloneTabById] = useState<Record<string, StandaloneTab>>({});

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

  useEffect(() => {
    if (!filterMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filterMenuOpen]);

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
    const completed = appointments.filter((a) => a.status === 'completed').length;
    const tomorrowCount = appointments.filter(
      (a) =>
        (a.status === 'pending' || a.status === 'confirmed') && isTomorrowInBaku(a.preferredDate)
    ).length;
    const recallCount = appointments.filter((a) => a.followUpStatus === 'pending').length;
    const urgentCount =
      appointments.filter((a) => (a.intake?.aiAssessment?.redFlagCount ?? 0) > 0).length +
      standaloneIntakes.filter((i) => (i.aiAssessment?.redFlagCount ?? 0) > 0).length;
    return {
      total,
      pending,
      confirmed,
      completed,
      tomorrowCount,
      recallCount,
      urgentCount,
    };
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
      if (statusFilter !== 'all' && appt.status !== statusFilter) {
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
  }, [appointments, lensFilter, statusFilter, searchQuery]);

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

  const monthLabel = `${AZ_MONTH_NAMES[viewMonth - 1]} ${viewYear}`;
  const visibleYmPrefix = `${String(viewYear).padStart(4, '0')}-${String(viewMonth).padStart(2, '0')}`;
  const monthAppointmentCount = useMemo(
    () =>
      filteredAppointments.filter((a) => a.preferredDate.slice(0, 7) === visibleYmPrefix).length,
    [filteredAppointments, visibleYmPrefix]
  );

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const ym = parseYearMonth(todayIso);
    setViewYear(ym.year);
    setViewMonth(ym.month);
  };

  const activeFilterLabel = useMemo(() => {
    if (lensFilter === 'urgent') return 'Təcili';
    if (lensFilter === 'tomorrow') return 'Sabah';
    if (lensFilter === 'recall') return 'Nəzarət';
    if (statusFilter === 'pending') return 'Gözləmədə';
    if (statusFilter === 'confirmed') return 'Təsdiqlənmiş';
    if (statusFilter === 'completed') return 'Tamamlanmış';
    return 'Hamısı';
  }, [lensFilter, statusFilter]);

  const isFiltered = statusFilter !== 'all' || lensFilter !== 'all';

  const handleSelectStatusFilter = (nextStatus: StatusTab) => {
    setStatusFilter(nextStatus);
    setLensFilter('all');
    setFilterMenuOpen(false);
  };

  const handleSelectLensFilter = (nextLens: InboxLens) => {
    setStatusFilter('all');
    setLensFilter((cur) => (cur === nextLens ? 'all' : nextLens));
    setFilterMenuOpen(false);
  };

  const activeAppointment = useMemo(
    () =>
      activeAppointmentId ? (appointments.find((a) => a.id === activeAppointmentId) ?? null) : null,
    [activeAppointmentId, appointments]
  );

  const activeStandaloneIntake = useMemo(
    () =>
      activeStandaloneId
        ? (standaloneIntakes.find((i) => i.id === activeStandaloneId) ?? null)
        : null,
    [activeStandaloneId, standaloneIntakes]
  );

  const handleOpenAppointmentDrawer = (appt: InspectedAppointment) => {
    setActiveStandaloneId(null);
    setActiveAppointmentId(appt.id);
    const hasIntake = isDoctor && Boolean(appt.intake);
    setDossierTabById((prev) => ({
      ...prev,
      [appt.id]: prev[appt.id] ?? (hasIntake ? 'ai' : 'notes'),
    }));
  };

  const handleOpenStandaloneDrawer = (intake: InspectedIntake) => {
    setActiveAppointmentId(null);
    setActiveStandaloneId(intake.id);
    setStandaloneTabById((prev) => ({
      ...prev,
      [intake.id]: prev[intake.id] ?? 'ai',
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
      try {
        await navigator.clipboard.writeText(json.data.publicUrl);
        setCopiedInviteId(appt.id);
        setTimeout(() => setCopiedInviteId((cur) => (cur === appt.id ? null : cur)), 2500);
      } catch {
        // Optional clipboard
      }
    } catch {
      setErrorBanner('Şəbəkə xətası baş verdi.');
    } finally {
      setReviewInviteLoadingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* ONE Ultra-Clean Compact Control Row (Reclaims Full Vertical Space for Calendar) */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-1">
        {/* Left: Month Heading + Subtle Navigation + Quiet Count */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {viewMode === 'calendar' ? (
            <>
              <h1
                data-testid="calendar-month-heading"
                className="font-serif text-xl font-medium tracking-tight text-ink sm:text-[1.45rem]"
              >
                {monthLabel}
              </h1>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Əvvəlki ay"
                  data-testid="calendar-prev-month"
                  className="studio-control inline-flex h-8 w-8 cursor-pointer items-center justify-center border bg-surface-elevated text-ink-secondary transition-colors hover:border-border-strong hover:bg-canvas hover:text-ink"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleGoToday}
                  data-testid="calendar-today-btn"
                  className="studio-control inline-flex h-8 cursor-pointer items-center justify-center border bg-surface-elevated px-2.5 text-xs font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-subtle/50 hover:text-primary"
                >
                  Bu gün
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Növbəti ay"
                  data-testid="calendar-next-month"
                  className="studio-control inline-flex h-8 w-8 cursor-pointer items-center justify-center border bg-surface-elevated text-ink-secondary transition-colors hover:border-border-strong hover:bg-canvas hover:text-ink"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {monthAppointmentCount} qəbul
              </span>
            </>
          ) : (
            <>
              <h1 className="font-serif text-xl font-medium tracking-tight text-ink sm:text-[1.45rem]">
                Qəbullar
              </h1>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {filteredAppointments.length} qəbul
              </span>
            </>
          )}
        </div>

        {/* Right: Compact Search + Unified Filter Popover + Təqvim | Siyahı */}
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div className="relative min-w-[160px] flex-1 sm:w-52 sm:flex-none lg:w-56">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Axtarış..."
              aria-label="Qəbullar üzrə axtarış"
              className="studio-control h-9 w-full border bg-surface-elevated pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-muted transition-colors focus:border-primary focus:outline-none"
            />
          </div>

          {/* Single Clean Status & Priority Filter Popover */}
          <div ref={filterMenuRef} className="relative shrink-0">
            <button
              type="button"
              data-testid="inbox-filter-trigger"
              aria-haspopup="menu"
              aria-expanded={filterMenuOpen}
              onClick={() => setFilterMenuOpen((prev) => !prev)}
              className={cn(
                'studio-control inline-flex h-9 cursor-pointer items-center gap-1.5 border px-3 text-xs transition-colors',
                isFiltered
                  ? 'border-primary-border bg-primary-subtle font-semibold text-primary'
                  : 'bg-surface-elevated font-medium text-ink-secondary hover:border-border-strong hover:text-ink'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isFiltered ? activeFilterLabel : 'Filtr'}</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-150',
                  filterMenuOpen && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </button>

            {filterMenuOpen && (
              <div
                role="menu"
                aria-label="Status və prioritet filtrləri"
                data-testid="inbox-filter-menu"
                className="studio-filter-popover absolute right-0 top-full z-30 mt-1.5 w-60 p-1.5"
              >
                <div className="space-y-0.5">
                  {(
                    [
                      {
                        key: 'all' as const,
                        label: 'Hamısı',
                        count: kpis.total,
                        dotClass: 'studio-dot-neutral',
                        testId: 'inbox-filter-all',
                      },
                      {
                        key: 'pending' as const,
                        label: 'Gözləmədə',
                        count: kpis.pending,
                        dotClass: 'studio-dot-pending',
                        testId: 'inbox-status-tab-pending',
                      },
                      {
                        key: 'confirmed' as const,
                        label: 'Təsdiqlənmiş',
                        count: kpis.confirmed,
                        dotClass: 'studio-dot-confirmed',
                        testId: 'inbox-status-tab-confirmed',
                      },
                      {
                        key: 'completed' as const,
                        label: 'Tamamlanmış',
                        count: kpis.completed,
                        dotClass: 'studio-dot-completed',
                        testId: 'inbox-status-tab-completed',
                      },
                    ] as const
                  ).map((item) => {
                    const isSelected = lensFilter === 'all' && statusFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        data-testid={item.testId}
                        onClick={() => handleSelectStatusFilter(item.key)}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                          isSelected
                            ? 'bg-primary-subtle font-semibold text-primary'
                            : 'font-medium text-ink-secondary hover:bg-canvas hover:text-ink'
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={cn('h-2 w-2 rounded-full', item.dotClass)}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] opacity-75 tabular-nums">
                            {item.count}
                          </span>
                          {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="my-1.5 border-t border-hairline" />

                <div className="space-y-0.5">
                  {isDoctor && (
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={lensFilter === 'urgent'}
                      data-testid="inbox-filter-urgent"
                      onClick={() => handleSelectLensFilter('urgent')}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                        lensFilter === 'urgent'
                          ? 'studio-tone-urgent font-semibold'
                          : 'font-medium text-ink-secondary hover:bg-canvas hover:text-ink'
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="studio-dot-urgent h-2 w-2 rounded-full"
                          aria-hidden="true"
                        />
                        <span>Təcili diqqət</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] opacity-75 tabular-nums">
                          {kpis.urgentCount}
                        </span>
                        {lensFilter === 'urgent' && (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={lensFilter === 'tomorrow'}
                    data-testid="inbox-filter-tomorrow"
                    onClick={() => handleSelectLensFilter('tomorrow')}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                      lensFilter === 'tomorrow'
                        ? 'bg-primary-subtle font-semibold text-primary'
                        : 'font-medium text-ink-secondary hover:bg-canvas hover:text-ink'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <BellRing className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                      <span>Sabah</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] opacity-75 tabular-nums">
                        {kpis.tomorrowCount}
                      </span>
                      {lensFilter === 'tomorrow' && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={lensFilter === 'recall'}
                    data-testid="inbox-filter-recall"
                    onClick={() => handleSelectLensFilter('recall')}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                      lensFilter === 'recall'
                        ? 'bg-primary-subtle font-semibold text-primary'
                        : 'font-medium text-ink-secondary hover:bg-canvas hover:text-ink'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <CalendarPlus className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                      <span>Nəzarət</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        data-testid="recall-filter-count"
                        className="font-mono text-[11px] opacity-75 tabular-nums"
                      >
                        {kpis.recallCount}
                      </span>
                      {lensFilter === 'recall' && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Crisp Təqvim | Siyahı Segmented Toggle */}
          <div
            role="group"
            aria-label="Görünüş seçimi"
            className="studio-segmented inline-flex shrink-0 items-center gap-0.5"
          >
            <button
              type="button"
              data-testid="appointments-view-calendar"
              aria-pressed={viewMode === 'calendar'}
              onClick={() => setViewMode('calendar')}
              className={cn(
                'studio-segmented-btn inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 px-2.5 text-xs whitespace-nowrap',
                viewMode === 'calendar' ? 'font-semibold' : 'font-medium'
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Təqvim</span>
            </button>
            <button
              type="button"
              data-testid="appointments-view-list"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={cn(
                'studio-segmented-btn inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 px-2.5 text-xs whitespace-nowrap',
                viewMode === 'list' ? 'font-semibold' : 'font-medium'
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Siyahı</span>
            </button>
          </div>
        </div>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="studio-tone-urgent rounded-2xl border px-4 py-3 text-sm font-medium"
        >
          {errorBanner}
        </div>
      )}

      {/* Main Content: Default Spacious Təqvim OR Minimalist Single-Line Siyahı */}
      {viewMode === 'calendar' ? (
        <AppointmentsCalendarView
          appointments={filteredAppointments}
          regionalVisits={regionalSchedules}
          blockedDates={blockedDates}
          isDoctor={isDoctor}
          todayIso={todayIso}
          viewYear={viewYear}
          viewMonth={viewMonth}
          activeAppointmentId={activeAppointmentId}
          onNavigateMonth={(nextY, nextM) => {
            setViewYear(nextY);
            setViewMonth(nextM);
          }}
          onSelectAppointment={handleOpenAppointmentDrawer}
        />
      ) : (
        <div
          data-testid="appointments-list-view"
          className="studio-view-enter studio-surface overflow-hidden"
        >
          {filteredAppointments.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-ink-secondary">
              Seçilmiş filtr üzrə qəbul müraciəti tapılmadı.
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {filteredAppointments.map((appt) => {
                const statusInfo = STATUS_DOT_AND_LABEL[appt.status] ?? {
                  label: appt.status,
                  dotClass: 'studio-dot-neutral',
                };
                const relatedVisits = appt.phoneHash
                  ? (visitsByPhoneHash.get(appt.phoneHash) ?? [])
                  : [];
                const isReturning = relatedVisits.length >= 2;
                const allAttachments = isDoctor ? (appt.intake?.attachments ?? []) : [];
                const photoCount = allAttachments.filter(
                  (a) => a.mimeType !== 'application/pdf'
                ).length;
                const pdfCount = allAttachments.filter(
                  (a) => a.mimeType === 'application/pdf'
                ).length;
                const hasAi = isDoctor && Boolean(appt.intake?.aiAssessment);
                const redFlags = isDoctor ? (appt.intake?.aiAssessment?.redFlagCount ?? 0) : 0;
                const isActive = activeAppointmentId === appt.id;

                return (
                  <li key={appt.id} data-testid={`appointment-row-${appt.referenceCode}`}>
                    <button
                      type="button"
                      data-testid={`appointment-row-trigger-${appt.referenceCode}`}
                      onClick={() => handleOpenAppointmentDrawer(appt)}
                      className={cn(
                        'group flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors sm:px-6',
                        isActive ? 'bg-primary-subtle/40' : 'hover:bg-canvas'
                      )}
                    >
                      {/* Left: Organic Status Dot + Patient Name + Subtle Code */}
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          title={statusInfo.label}
                          className={cn('h-2.5 w-2.5 shrink-0 rounded-full', statusInfo.dotClass)}
                          aria-hidden="true"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
                          <span className="truncate text-sm font-semibold text-ink transition-colors group-hover:text-primary">
                            {appt.patientName}
                          </span>
                          <span className="hidden shrink-0 font-mono text-[11px] text-ink-muted md:inline">
                            {appt.referenceCode}
                          </span>
                          <span className="text-xs text-ink-secondary sm:hidden">
                            {formatHumanDate(appt.preferredDate, 'az')} ·{' '}
                            {appt.consultationType === 'online' ? 'Onlayn' : appt.city}
                          </span>
                        </div>
                      </div>

                      {/* Middle: Date & Time + City (Desktop Single Line) */}
                      <div className="hidden shrink-0 items-center gap-5 text-xs text-ink-secondary sm:flex">
                        <span className="w-[170px] tabular-nums">
                          {formatHumanDate(appt.preferredDate, 'az', { includeYear: false })} ·{' '}
                          {TIME_WINDOW_SHORT[appt.preferredTimeWindow] ?? appt.preferredTimeWindow}
                        </span>
                        <span className="inline-flex w-[112px] items-center gap-1.5 truncate text-ink">
                          {appt.consultationType === 'online' && (
                            <Video
                              className="h-3.5 w-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">
                            {appt.consultationType === 'online' ? 'Onlayn' : appt.city}
                          </span>
                        </span>
                        <span className="hidden w-[96px] text-right text-[11px] text-ink-muted xl:inline">
                          {statusInfo.label}
                        </span>
                      </div>

                      {/* Right: At Most 1-2 Tiny Quiet Monochrome Icons + Chevron */}
                      <div className="flex shrink-0 items-center gap-2 text-ink-muted">
                        {redFlags > 0 && (
                          <span
                            title={`Təcili diqqət (${redFlags})`}
                            className="inline-flex items-center"
                          >
                            <ShieldAlert
                              className="h-3.5 w-3.5 text-ink"
                              aria-label="Təcili diqqət"
                            />
                            <span
                              className="studio-dot-urgent -ml-0.5 -mt-2 h-1.5 w-1.5 rounded-full"
                              aria-hidden="true"
                            />
                          </span>
                        )}
                        {photoCount > 0 ? (
                          <Camera className="h-3.5 w-3.5" aria-label={`${photoCount} foto`} />
                        ) : pdfCount > 0 ? (
                          <FileText className="h-3.5 w-3.5" aria-label={`${pdfCount} PDF`} />
                        ) : null}
                        {hasAi && redFlags === 0 && (
                          <Sparkles className="h-3.5 w-3.5" aria-label="AI xülasə" />
                        )}
                        {isReturning && !hasAi && photoCount === 0 && (
                          <History className="h-3.5 w-3.5" aria-label="Təkrar pasiyent" />
                        )}
                        <ChevronRight
                          className="h-4 w-4 opacity-50 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Standalone Intakes Section (Neatly Below Calendar / List — Opens Full-Screen Dossier) */}
      {isDoctor && filteredStandaloneIntakes.length > 0 && (
        <section className="space-y-2.5 pt-2">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif text-lg font-medium text-ink">
              Müstəqil ön anamnez müraciətləri
            </h2>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {filteredStandaloneIntakes.length}
            </span>
          </div>

          <div className="studio-surface overflow-hidden">
            <ul className="divide-y divide-hairline">
              {filteredStandaloneIntakes.map((intake) => {
                const redFlags = intake.aiAssessment?.redFlagCount ?? 0;
                const allAtts = intake.attachments ?? [];
                const photoCount = allAtts.filter((a) => a.mimeType !== 'application/pdf').length;
                const pdfCount = allAtts.filter((a) => a.mimeType === 'application/pdf').length;
                const specialtyLabel = resolveSpecialtyLabelAz(intake.specialtySlug);

                return (
                  <li key={intake.id} data-testid={`standalone-intake-row-${intake.id}`}>
                    <button
                      type="button"
                      data-testid={`expand-standalone-${intake.id}`}
                      onClick={() => handleOpenStandaloneDrawer(intake)}
                      className="group flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-canvas sm:px-6"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          className={cn(
                            'h-2.5 w-2.5 shrink-0 rounded-full',
                            redFlags > 0 ? 'studio-dot-urgent' : 'studio-dot-confirmed'
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-ink group-hover:text-primary">
                              {intake.patientName || 'Anonim pasiyent'}
                            </span>
                            {intake.referenceCodeProvided && (
                              <span className="font-mono text-[11px] text-ink-muted">
                                {intake.referenceCodeProvided}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-ink-secondary">
                            <span>{specialtyLabel}</span>
                            {' · '}
                            <span>
                              {formatHumanDate(intake.createdAt, 'az', { includeYear: true })}
                            </span>
                            {intake.patientPhone && (
                              <>
                                {' · '}
                                <span className="font-mono tabular-nums">
                                  {intake.patientPhone}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5 text-ink-muted">
                        {photoCount > 0 && (
                          <span
                            data-testid={`standalone-photo-badge-${intake.id}`}
                            className="inline-flex items-center gap-1 text-xs"
                          >
                            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="font-mono text-[11px] tabular-nums">{photoCount}</span>
                          </span>
                        )}
                        {pdfCount > 0 && (
                          <span
                            data-testid={`standalone-pdf-badge-${intake.id}`}
                            className="inline-flex items-center gap-1 text-xs"
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="font-mono text-[11px] tabular-nums">
                              {pdfCount} PDF
                            </span>
                          </span>
                        )}
                        <ChevronRight
                          className="h-4 w-4 opacity-50 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Full-Screen Patient Dossier */}
      {activeAppointment && (
        <PatientDossierDrawer
          appointment={activeAppointment}
          isDoctor={isDoctor}
          relatedVisits={
            activeAppointment.phoneHash
              ? (visitsByPhoneHash.get(activeAppointment.phoneHash) ?? [])
              : []
          }
          intakeSchema={intakeSchema}
          clinicianDisclaimer={clinicianDisclaimer}
          activeTab={
            isDoctor && activeAppointment.intake
              ? (dossierTabById[activeAppointment.id] ?? 'ai')
              : 'notes'
          }
          onChangeTab={(tab) =>
            setDossierTabById((prev) => ({ ...prev, [activeAppointment.id]: tab }))
          }
          updatingStatus={updatingId === activeAppointment.id}
          onStatusChange={handleStatusChange}
          noteDraft={noteDrafts[activeAppointment.id] ?? activeAppointment.clinicianNote ?? ''}
          onNoteDraftChange={(val) => {
            setNoteDrafts((prev) => ({ ...prev, [activeAppointment.id]: val }));
            if (savedNoteId === activeAppointment.id) setSavedNoteId(null);
          }}
          savingNote={savingNoteId === activeAppointment.id}
          savedNote={savedNoteId === activeAppointment.id}
          noteTransferredNotice={noteTransferredNoticeId === activeAppointment.id}
          onSaveNote={() => void handleSaveClinicianNote(activeAppointment)}
          onAppendNoteFromAi={(snippet) => handleAppendNoteFromAi(activeAppointment, snippet)}
          recallDraft={getRecallDraft(activeAppointment)}
          onRecallDraftChange={(patch) => updateRecallDraft(activeAppointment, patch)}
          savingRecall={savingRecallId === activeAppointment.id}
          savedRecall={savedRecallId === activeAppointment.id}
          onSaveRecall={() => void handleSaveFollowUp(activeAppointment)}
          reviewInvite={reviewInvitesByAppt[activeAppointment.id] ?? null}
          reviewInviteLoading={reviewInviteLoadingId === activeAppointment.id}
          copiedInvite={copiedInviteId === activeAppointment.id}
          onGenerateReviewInvite={() => void handleGenerateReviewInvite(activeAppointment)}
          onCopyReviewInvite={() => {
            const invite = reviewInvitesByAppt[activeAppointment.id];
            if (!invite) return;
            void navigator.clipboard
              .writeText(invite.publicUrl)
              .then(() => {
                setCopiedInviteId(activeAppointment.id);
                setTimeout(
                  () => setCopiedInviteId((c) => (c === activeAppointment.id ? null : c)),
                  2000
                );
              })
              .catch(() => {});
          }}
          onOpenAftercare={() => setAftercareTarget(activeAppointment)}
          onAssessmentUpdated={onAssessmentUpdated}
          whatsappConfirmationUrl={buildWhatsappConfirmationUrl(activeAppointment)}
          whatsappTomorrowReminderUrl={buildWhatsappTomorrowReminderUrl(activeAppointment)}
          whatsappRecallUrl={buildWhatsappRecallUrl(
            activeAppointment,
            getRecallDraft(activeAppointment).followUpDate,
            getRecallDraft(activeAppointment).followUpReason
          )}
          suspendEscapeClose={Boolean(aftercareTarget)}
          onClose={() => setActiveAppointmentId(null)}
        />
      )}

      {/* Full-Screen Standalone Intake Dossier */}
      {activeStandaloneIntake && (
        <StandaloneIntakeDrawer
          intake={activeStandaloneIntake}
          intakeSchema={intakeSchema}
          clinicianDisclaimer={clinicianDisclaimer}
          activeTab={standaloneTabById[activeStandaloneIntake.id] ?? 'ai'}
          onChangeTab={(tab) =>
            setStandaloneTabById((prev) => ({ ...prev, [activeStandaloneIntake.id]: tab }))
          }
          onAssessmentUpdated={onAssessmentUpdated}
          onClose={() => setActiveStandaloneId(null)}
        />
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
