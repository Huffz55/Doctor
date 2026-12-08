'use client';

import { useMemo, useState } from 'react';
import {
  CalendarClock,
  Camera,
  ChevronDown,
  ChevronUp,
  FileText,
  MessageCircle,
  ShieldAlert,
  Video,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input, NativeSelect } from '@/components/ui/input';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { IntakeSchemaDefinition } from '@/modules/intake/schema-loader';
import type {
  InspectedAiAssessment,
  InspectedAppointment,
  InspectedIntake,
} from '../../../scripts/lib/clinic-ops';
import { IntakeDetailPanel } from './intake-detail-panel';

interface AppointmentsInboxTabProps {
  appointments: InspectedAppointment[];
  standaloneIntakes: InspectedIntake[];
  intakeSchema: IntakeSchemaDefinition;
  clinicianDisclaimer: string;
  onStatusUpdated: (appointmentId: string, nextStatus: string) => void;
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

export function AppointmentsInboxTab({
  appointments,
  standaloneIntakes,
  intakeSchema,
  clinicianDisclaimer,
  onStatusUpdated,
  onAssessmentUpdated,
}: AppointmentsInboxTabProps) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const kpis = useMemo(() => {
    const total = appointments.length;
    const pending = appointments.filter((a) => a.status === 'pending').length;
    const confirmed = appointments.filter((a) => a.status === 'confirmed').length;
    const withIntake =
      appointments.filter((a) => a.intake !== null).length + standaloneIntakes.length;
    const urgentCount =
      appointments.filter((a) => (a.intake?.aiAssessment?.redFlagCount ?? 0) > 0).length +
      standaloneIntakes.filter((i) => (i.aiAssessment?.redFlagCount ?? 0) > 0).length;
    return { total, pending, confirmed, withIntake, urgentCount };
  }, [appointments, standaloneIntakes]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((appt) => {
      if (statusFilter === 'urgent') {
        if ((appt.intake?.aiAssessment?.redFlagCount ?? 0) === 0) return false;
      } else if (statusFilter !== 'all' && appt.status !== statusFilter) {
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
  }, [appointments, statusFilter, searchQuery]);

  const filteredStandaloneIntakes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return standaloneIntakes.filter((intake) => {
      if (statusFilter === 'urgent' && (intake.aiAssessment?.redFlagCount ?? 0) === 0) {
        return false;
      }
      if (!q) return true;
      return (
        (intake.patientName ?? '').toLowerCase().includes(q) ||
        (intake.patientPhone ?? '').toLowerCase().includes(q) ||
        (intake.referenceCodeProvided ?? '').toLowerCase().includes(q) ||
        intake.specialtySlug.toLowerCase().includes(q)
      );
    });
  }, [standaloneIntakes, statusFilter, searchQuery]);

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

  return (
    <div className="space-y-8">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
          <p className="text-xs font-medium text-ink-muted">Ümumi sorğular</p>
          <p className="mt-2 font-serif text-3xl font-medium text-ink tabular-nums">{kpis.total}</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
          <p className="text-xs font-medium text-ink-muted">Gözləmədə</p>
          <p className="mt-2 font-serif text-3xl font-medium text-warning-fg tabular-nums">
            {kpis.pending}
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
          <p className="text-xs font-medium text-ink-muted">Təsdiqlənmiş</p>
          <p className="mt-2 font-serif text-3xl font-medium text-primary tabular-nums">
            {kpis.confirmed}
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
          <p className="text-xs font-medium text-ink-muted">Ön anamnezli</p>
          <p className="mt-2 font-serif text-3xl font-medium text-success-fg tabular-nums">
            {kpis.withIntake}
          </p>
        </div>
      </div>

      {/* Filter + Search Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'Hamısı' },
            { key: 'urgent', label: 'Təcili diqqət' },
            { key: 'pending', label: 'Gözləmədə' },
            { key: 'confirmed', label: 'Təsdiqlənmiş' },
            { key: 'completed', label: 'Tamamlanmış' },
            { key: 'cancelled', label: 'Ləğv edilib' },
          ].map((item) => {
            const isUrgentPill = item.key === 'urgent';
            const isActive = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-testid={`inbox-filter-${item.key}`}
                aria-pressed={isActive}
                onClick={() => setStatusFilter(item.key)}
                className={
                  isUrgentPill
                    ? isActive
                      ? 'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-danger-fg bg-danger-bg px-3.5 text-xs font-semibold text-danger-fg'
                      : 'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-danger-fg/35 bg-canvas px-3.5 text-xs font-medium text-danger-fg hover:bg-danger-bg/60'
                    : isActive
                      ? 'min-h-[40px] cursor-pointer rounded-[var(--radius-md)] border border-primary bg-primary-subtle px-3.5 text-xs font-semibold text-primary'
                      : 'min-h-[40px] cursor-pointer rounded-[var(--radius-md)] border border-hairline bg-canvas px-3.5 text-xs font-medium text-ink-secondary hover:border-border-strong'
                }
              >
                {isUrgentPill && <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{item.label}</span>
                {isUrgentPill && kpis.urgentCount > 0 && (
                  <span className="rounded-[var(--radius-sm)] bg-danger-fg px-1.5 py-0.5 font-mono text-[11px] font-semibold text-canvas tabular-nums">
                    {kpis.urgentCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="w-full sm:w-72">
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kod, ad, telefon və ya şəhər..."
            aria-label="Qəbullar üzrə axtarış"
          />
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

      {/* Appointments Inbox List */}
      <div className="overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
        {filteredAppointments.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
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
              const hasIntake = Boolean(appt.intake);
              const redFlags = appt.intake?.aiAssessment?.redFlagCount ?? 0;
              const photoCount = appt.intake?.attachments?.length ?? 0;

              return (
                <div key={appt.id} data-testid={`appointment-row-${appt.referenceCode}`}>
                  <div
                    onClick={
                      hasIntake ? () => setExpandedId(isExpanded ? null : appt.id) : undefined
                    }
                    className={
                      hasIntake
                        ? 'flex cursor-pointer flex-col justify-between gap-4 p-5 transition-colors hover:bg-surface-subtle/60 lg:flex-row lg:items-center'
                        : 'flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center'
                    }
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-[var(--radius-sm)] border border-hairline bg-surface-subtle px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                          {appt.referenceCode}
                        </span>
                        <span className="font-medium text-ink">{appt.patientName}</span>
                        <span className="font-mono text-xs text-ink-secondary tabular-nums">
                          {appt.patientPhone}
                        </span>
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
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
                        {appt.intake && (
                          <Badge variant={redFlags > 0 ? 'danger' : 'primary'}>
                            <FileText className="mr-1 h-3 w-3" aria-hidden="true" />
                            {redFlags > 0 ? `Ön anamnez · ${redFlags} xəbərdarlıq` : 'Ön anamnezli'}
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

                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={buildWhatsappConfirmationUrl(appt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>WhatsApp təsdiq</span>
                      </a>

                      <div className="w-40" onClick={(e) => e.stopPropagation()}>
                        <NativeSelect
                          aria-label={`${appt.referenceCode} statusu`}
                          value={appt.status}
                          disabled={updatingId === appt.id}
                          onChange={(e) => handleStatusChange(appt.id, e.target.value)}
                          className="min-h-[40px] py-1.5 text-xs"
                        >
                          <option value="pending">Gözləmədə</option>
                          <option value="confirmed">Təsdiqlənmiş</option>
                          <option value="completed">Tamamlanmış</option>
                          <option value="cancelled">Ləğv edilib</option>
                        </NativeSelect>
                      </div>

                      {appt.intake && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedId(isExpanded ? null : appt.id);
                          }}
                          aria-expanded={isExpanded}
                          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-primary/35 bg-primary-subtle px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-border/40"
                        >
                          <span>Anamnez və AI</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && appt.intake && (
                    <IntakeDetailPanel
                      intake={appt.intake}
                      schema={intakeSchema}
                      clinicianDisclaimer={clinicianDisclaimer}
                      onAssessmentUpdated={onAssessmentUpdated}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Standalone Intakes Section */}
      {filteredStandaloneIntakes.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-serif text-xl font-medium text-ink">
            Müstəqil ön anamnez müraciətləri ·{' '}
            <span className="font-mono text-base text-ink-secondary tabular-nums">
              {filteredStandaloneIntakes.length}
            </span>
          </h3>
          <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
            {filteredStandaloneIntakes.map((intake) => {
              const isExpanded = expandedId === intake.id;
              const redFlags = intake.aiAssessment?.redFlagCount ?? 0;
              const photoCount = intake.attachments?.length ?? 0;

              return (
                <div key={intake.id} data-testid={`standalone-intake-row-${intake.id}`}>
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : intake.id)}
                    className="flex cursor-pointer flex-col justify-between gap-3 p-5 transition-colors hover:bg-surface-subtle/60 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">
                          {intake.patientName ?? 'Adsız qeyd'}
                        </span>
                        {intake.patientPhone && (
                          <span className="font-mono text-xs text-ink-secondary tabular-nums">
                            {intake.patientPhone}
                          </span>
                        )}
                        {intake.referenceCodeProvided && (
                          <span className="rounded-[var(--radius-sm)] border border-hairline bg-surface-subtle px-2 py-0.5 font-mono text-xs text-ink-secondary">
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
                        {redFlags > 0 && <Badge variant="danger">{redFlags} xəbərdarlıq</Badge>}
                      </div>
                      <p className="text-xs text-ink-muted">
                        İxtisas: {intake.specialtySlug} ·{' '}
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
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-primary/35 bg-primary-subtle px-3 text-xs font-semibold text-primary"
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
                    <IntakeDetailPanel
                      intake={intake}
                      schema={intakeSchema}
                      clinicianDisclaimer={clinicianDisclaimer}
                      onAssessmentUpdated={onAssessmentUpdated}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
