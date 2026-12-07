'use client';

import { useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect } from '@/components/ui/input';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type {
  ClinicianRegionalLocationDTO,
  ClinicianRegionalScheduleDTO,
} from '@/modules/clinician';

interface RegionalSchedulesTabProps {
  schedules: ClinicianRegionalScheduleDTO[];
  locations: ClinicianRegionalLocationDTO[];
  onSchedulesChanged: (nextSchedules: ClinicianRegionalScheduleDTO[]) => void;
}

const WEEKDAY_BY_SLUG: Record<string, string> = {
  lenkeran: 'Şənbə',
  seki: 'Şənbə',
  gence: 'Bazar',
  salyan: 'Bazar',
};

export function RegionalSchedulesTab({
  schedules,
  locations,
  onSchedulesChanged,
}: RegionalSchedulesTabProps) {
  const [locationId, setLocationId] = useState(locations[0]?.id ?? '');
  const [visitDate, setVisitDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('16:00');
  const [notesAz, setNotesAz] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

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
                {loc.city} ({WEEKDAY_BY_SLUG[loc.slug] ?? ''})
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
          <Label htmlFor="regional-note">Qeyd (istəyə bağlı)</Label>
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
    </div>
  );
}
