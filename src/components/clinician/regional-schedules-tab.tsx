'use client';

import { useMemo, useState } from 'react';
import { Bell, Calendar, CalendarOff, Check, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect } from '@/components/ui/input';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { BlockedDateItem, BlockedDateScope } from '@/lib/scheduling/clinic-dates';
import type {
  ClinicianRegionalLocationDTO,
  ClinicianRegionalScheduleDTO,
  ClinicianWaitlistEntryDTO,
} from '@/modules/clinician';
import {
  WAITLIST_CITIES,
  WAITLIST_CITY_LABELS,
  type WaitlistCitySlug,
} from '@/modules/waitlist/constants';

interface RegionalSchedulesTabProps {
  schedules: ClinicianRegionalScheduleDTO[];
  locations: ClinicianRegionalLocationDTO[];
  blockedDates: BlockedDateItem[];
  waitlist: ClinicianWaitlistEntryDTO[];
  onSchedulesChanged: (nextSchedules: ClinicianRegionalScheduleDTO[]) => void;
  onBlockedDatesChanged: (nextBlocked: BlockedDateItem[]) => void;
  onWaitlistChanged: (nextWaitlist: ClinicianWaitlistEntryDTO[]) => void;
}

const BLOCKED_SCOPE_LABELS: Record<BlockedDateScope, string> = {
  all: 'Bütün qəbullar',
  baku: 'Yalnız Bakı',
  regional: 'Yalnız regionlar',
};

const WEEKDAY_BY_SLUG: Record<string, string> = {
  lenkeran: 'Şənbə',
  seki: 'Şənbə',
  gence: 'Bazar',
  salyan: 'Bazar',
};

function buildWaitlistWhatsappUrl(
  entry: ClinicianWaitlistEntryDTO,
  nextSchedule?: ClinicianRegionalScheduleDTO
): string {
  const digits = entry.phone.replace(/\D/g, '');
  const datePart = nextSchedule
    ? `${formatHumanDate(nextSchedule.visitDate, 'az', { includeYear: true })} tarixində ${nextSchedule.startTime}–${nextSchedule.endTime} saatlarında`
    : 'yaxın günlərdə';
  const text = `Salam ${entry.fullName}, Dr. Pərviz Dadaşovun ${entry.cityLabel} üzrə növbəti qəbulu ${datePart} keçiriləcək. Qəbula yazılmaq üçün cavab yaza bilərsiniz.`;
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
}

export function RegionalSchedulesTab({
  schedules,
  locations,
  blockedDates,
  waitlist,
  onSchedulesChanged,
  onBlockedDatesChanged,
  onWaitlistChanged,
}: RegionalSchedulesTabProps) {
  const [locationId, setLocationId] = useState(locations[0]?.id ?? '');
  const [visitDate, setVisitDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('16:00');
  const [notesAz, setNotesAz] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busyWaitlistId, setBusyWaitlistId] = useState<string | null>(null);
  const [blockStartDate, setBlockStartDate] = useState('');
  const [blockEndDate, setBlockEndDate] = useState('');
  const [blockScope, setBlockScope] = useState<BlockedDateScope>('all');
  const [blockReason, setBlockReason] = useState('');
  const [blockSubmitting, setBlockSubmitting] = useState(false);
  const [deletingBlockId, setDeletingBlockId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const nextScheduleByCity = useMemo(() => {
    const map = new Map<string, ClinicianRegionalScheduleDTO>();
    for (const s of schedules) {
      if (!map.has(s.locationSlug)) {
        map.set(s.locationSlug, s);
      }
    }
    return map;
  }, [schedules]);

  const waitlistByCity = useMemo(() => {
    const grouped = new Map<WaitlistCitySlug, ClinicianWaitlistEntryDTO[]>();
    for (const city of WAITLIST_CITIES) {
      grouped.set(city, []);
    }
    for (const item of waitlist) {
      const list = grouped.get(item.city) ?? [];
      list.push(item);
      grouped.set(item.city, list);
    }
    return grouped;
  }, [waitlist]);

  const handleToggleWaitlistNotified = async (entry: ClinicianWaitlistEntryDTO) => {
    const nextStatus = entry.status === 'notified' ? 'waiting' : 'notified';
    setBusyWaitlistId(entry.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/waitlist/${entry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Status yenilənə bilmədi.');
        return;
      }
      onWaitlistChanged(
        waitlist.map((w) => (w.id === entry.id ? { ...w, status: nextStatus } : w))
      );
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyWaitlistId(null);
    }
  };

  const handleDeleteWaitlist = async (id: string) => {
    setBusyWaitlistId(id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/waitlist/${id}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Qeyd silinə bilmədi.');
        return;
      }
      onWaitlistChanged(waitlist.filter((w) => w.id !== id));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyWaitlistId(null);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!locationId || !visitDate) {
      setError('Zəhmət olmasa şəhər və tarixi seçin.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/clinician/regional-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId,
          visitDate,
          startTime,
          endTime,
          notesAz: notesAz.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianRegionalScheduleDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Regional tarix əlavə edilə bilmədi.');
        return;
      }

      const next = [...schedules, json.data].sort((a, b) => a.visitDate.localeCompare(b.visitDate));
      onSchedulesChanged(next);
      setVisitDate('');
      setNotesAz('');
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/regional-schedules/${id}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Tarix silinə bilmədi.');
        return;
      }
      onSchedulesChanged(schedules.filter((s) => s.id !== id));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddBlockedDates = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!blockStartDate) {
      setError('Zəhmət olmasa tarixi seçin.');
      return;
    }

    setBlockSubmitting(true);
    try {
      const res = await fetch('/api/clinician/blocked-dates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: blockStartDate,
          endDate: blockEndDate || null,
          scope: blockScope,
          reason: blockReason.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: BlockedDateItem[];
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Tarix əlavə edilə bilmədi.');
        return;
      }
      const byDate = new Map(blockedDates.map((item) => [item.date, item]));
      for (const item of json.data) {
        byDate.set(item.date, item);
      }
      const next = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
      onBlockedDatesChanged(next);
      setBlockStartDate('');
      setBlockEndDate('');
      setBlockReason('');
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBlockSubmitting(false);
    }
  };

  const handleDeleteBlockedDate = async (id: string) => {
    setDeletingBlockId(id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/blocked-dates?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Tarix silinə bilmədi.');
        return;
      }
      onBlockedDatesChanged(blockedDates.filter((item) => item.id !== id));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setDeletingBlockId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-medium text-ink">Regional Qəbul Tarixləri</h2>
        <p className="text-sm text-ink-secondary">
          Əlavə edilən və ya silinən tarixlər saytdakı qəbul cədvəlində dərhal yenilənir.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
        >
          {error}
        </div>
      )}

      {/* Inline Add Schedule Form */}
      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 items-end gap-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5 md:grid-cols-2 xl:flex xl:items-end"
      >
        <div className="space-y-1.5 xl:w-[204px] xl:shrink-0">
          <Label htmlFor="regional-city">Şəhər</Label>
          <NativeSelect
            id="regional-city"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.city} · {WEEKDAY_BY_SLUG[loc.slug] ?? 'Regional'}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="space-y-1.5 xl:w-[168px] xl:shrink-0">
          <Label htmlFor="regional-date">Tarix</Label>
          <Input
            id="regional-date"
            type="date"
            min={todayIso}
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            className="font-mono text-sm"
            required
          />
        </div>

        <div className="space-y-1.5 xl:w-[136px] xl:shrink-0">
          <Label htmlFor="regional-start">Başlama</Label>
          <Input
            id="regional-start"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="font-mono text-sm"
            required
          />
        </div>

        <div className="space-y-1.5 xl:w-[136px] xl:shrink-0">
          <Label htmlFor="regional-end">Bitmə</Label>
          <Input
            id="regional-end"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="font-mono text-sm"
            required
          />
        </div>

        <div className="space-y-1.5 md:col-span-2 xl:min-w-0 xl:flex-1">
          <Label htmlFor="regional-note">Qeyd</Label>
          <div className="flex gap-2">
            <Input
              id="regional-note"
              value={notesAz}
              onChange={(e) => setNotesAz(e.target.value)}
              placeholder="Məs: Klinika adı"
              className="min-w-0 flex-1"
            />
            <Button type="submit" disabled={submitting} className="shrink-0">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? '...' : 'Əlavə et'}</span>
            </Button>
          </div>
        </div>
      </form>

      {/* Upcoming Regional Dates List */}
      <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
        {schedules.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            Yaxınlaşan regional qəbul tarixi əlavə edilməyib.
          </div>
        ) : (
          schedules.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-medium text-ink">{item.city}</span>
                    <Badge variant="primary">
                      {WEEKDAY_BY_SLUG[item.locationSlug] ?? 'Regional'}
                    </Badge>
                  </div>
                  <p className="text-sm text-ink-secondary">
                    <span className="font-medium text-ink">
                      {formatHumanDate(item.visitDate, 'az', { includeYear: true })}
                    </span>
                    {' · '}
                    <span className="font-mono text-xs tabular-nums">
                      {item.startTime}–{item.endTime}
                    </span>
                    {item.notesAz ? ` · ${item.notesAz}` : ''}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleDelete(item.id)}
                disabled={deletingId === item.id}
                className="self-start text-danger-fg hover:border-danger-fg hover:bg-danger-bg sm:self-auto"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sil</span>
              </Button>
            </div>
          ))
        )}
      </div>

      {/* Blocked / Vacation / Congress Dates */}
      <div className="space-y-4 pt-4" data-testid="blocked-dates-section">
        <div>
          <h3 className="flex items-center gap-2 font-serif text-xl font-medium text-ink">
            <CalendarOff className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Qəbul aparılmayan günlər</span>
          </h3>
          <p className="text-sm text-ink-secondary">
            Konqres, məzuniyyət və ya qeyri-iş günlərini əlavə etdikdə həmin tarixlərə onlayn
            müraciət dərhal bağlanır.
          </p>
        </div>

        <form
          onSubmit={handleAddBlockedDates}
          data-testid="blocked-dates-form"
          className="grid grid-cols-1 items-end gap-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5 md:grid-cols-2 xl:flex xl:items-end"
        >
          <div className="space-y-1.5 xl:w-[168px] xl:shrink-0">
            <Label htmlFor="blocked-start-date">Başlanğıc tarixi</Label>
            <Input
              id="blocked-start-date"
              data-testid="blocked-start-date-input"
              type="date"
              min={todayIso}
              value={blockStartDate}
              onChange={(e) => setBlockStartDate(e.target.value)}
              className="font-mono text-sm"
              required
            />
          </div>

          <div className="space-y-1.5 xl:w-[168px] xl:shrink-0">
            <Label htmlFor="blocked-end-date">Bitmə tarixi</Label>
            <Input
              id="blocked-end-date"
              data-testid="blocked-end-date-input"
              type="date"
              min={blockStartDate || todayIso}
              value={blockEndDate}
              onChange={(e) => setBlockEndDate(e.target.value)}
              className="font-mono text-sm"
            />
          </div>

          <div className="space-y-1.5 xl:w-[184px] xl:shrink-0">
            <Label htmlFor="blocked-scope">Əhatə dairəsi</Label>
            <NativeSelect
              id="blocked-scope"
              data-testid="blocked-scope-select"
              value={blockScope}
              onChange={(e) => setBlockScope(e.target.value as BlockedDateScope)}
            >
              <option value="all">Bütün qəbullar</option>
              <option value="baku">Yalnız Bakı</option>
              <option value="regional">Yalnız regionlar</option>
            </NativeSelect>
          </div>

          <div className="space-y-1.5 md:col-span-2 xl:min-w-0 xl:flex-1">
            <Label htmlFor="blocked-reason">Səbəb</Label>
            <div className="flex gap-2">
              <Input
                id="blocked-reason"
                data-testid="blocked-reason-input"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Məsələn: Beynəlxalq konqres"
                className="min-w-0 flex-1"
              />
              <Button
                type="submit"
                disabled={blockSubmitting}
                data-testid="blocked-add-btn"
                className="shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{blockSubmitting ? '...' : 'Əlavə et'}</span>
              </Button>
            </div>
          </div>
        </form>

        <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
          {blockedDates.length === 0 ? (
            <div className="p-6 text-center text-sm text-ink-secondary">
              Qəbul aparılmayan gün əlavə edilməyib.
            </div>
          ) : (
            blockedDates.map((item) => (
              <div
                key={item.id}
                data-testid={`blocked-date-row-${item.date}`}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex flex-wrap items-center gap-2.5 text-sm">
                  <span className="font-mono font-medium text-ink tabular-nums">
                    {formatHumanDate(item.date, 'az', { includeYear: true })}
                  </span>
                  <Badge variant="warning">{BLOCKED_SCOPE_LABELS[item.scope] ?? item.scope}</Badge>
                  {item.reason && <span className="text-ink-secondary">{item.reason}</span>}
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  data-testid={`blocked-delete-${item.date}`}
                  onClick={() => handleDeleteBlockedDate(item.id)}
                  disabled={deletingBlockId === item.id}
                  className="self-start text-danger-fg hover:border-danger-fg hover:bg-danger-bg sm:self-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sil</span>
                </Button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Regional Waitlist Grouped by City */}
      <div className="space-y-4 pt-4" data-testid="clinician-waitlist-section">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-serif text-xl font-medium text-ink">
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Gözləmə siyahısı</span>
            </h3>
            <p className="text-sm text-ink-secondary">
              Növbəti regional qəbul günü açıldıqda xəbər almaq istəyən pasiyentlər.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {WAITLIST_CITIES.map((city) => {
              const items = waitlistByCity.get(city) ?? [];
              const waitingCount = items.filter((w) => w.status === 'waiting').length;
              return (
                <Badge key={city} variant={waitingCount > 0 ? 'primary' : 'neutral'}>
                  {WAITLIST_CITY_LABELS[city]} · {waitingCount}
                </Badge>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {WAITLIST_CITIES.map((city) => {
            const items = waitlistByCity.get(city) ?? [];
            const waitingCount = items.filter((w) => w.status === 'waiting').length;
            const nextSchedule = nextScheduleByCity.get(city);

            return (
              <div
                key={city}
                data-testid={`waitlist-city-group-${city}`}
                className="overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas"
              >
                <div className="flex items-center justify-between gap-2 border-b border-hairline bg-surface-subtle px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base font-medium text-ink">
                      {WAITLIST_CITY_LABELS[city]}
                    </span>
                    <Badge variant={waitingCount > 0 ? 'warning' : 'neutral'}>
                      {waitingCount} gözləyir
                    </Badge>
                  </div>
                  {nextSchedule && (
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {formatHumanDate(nextSchedule.visitDate, 'az')}
                    </span>
                  )}
                </div>

                {items.length === 0 ? (
                  <p className="p-4 text-xs text-ink-muted">Bu şəhər üzrə gözləyən yoxdur.</p>
                ) : (
                  <div className="divide-y divide-hairline">
                    {items.map((entry) => (
                      <div
                        key={entry.id}
                        data-testid={`waitlist-row-${entry.id}`}
                        className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-ink">{entry.fullName}</span>
                            <Badge variant={entry.status === 'notified' ? 'success' : 'warning'}>
                              {entry.status === 'notified'
                                ? 'Xəbər verildi'
                                : entry.status === 'booked'
                                  ? 'Qəbula yazılıb'
                                  : 'Gözləyir'}
                            </Badge>
                          </div>
                          <p className="font-mono text-xs text-ink-secondary tabular-nums">
                            {entry.phone}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={buildWaitlistWhatsappUrl(entry, nextSchedule)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-2.5 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>WhatsApp dəvət</span>
                          </a>

                          <Button
                            type="button"
                            variant={entry.status === 'notified' ? 'secondary' : 'primary'}
                            size="sm"
                            disabled={busyWaitlistId === entry.id}
                            onClick={() => handleToggleWaitlistNotified(entry)}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {entry.status === 'notified' ? 'Gözləyir et' : 'Xəbər verildi'}
                            </span>
                          </Button>

                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busyWaitlistId === entry.id}
                            onClick={() => handleDeleteWaitlist(entry.id)}
                            aria-label="Qeydi sil"
                            className="text-danger-fg hover:border-danger-fg hover:bg-danger-bg"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
