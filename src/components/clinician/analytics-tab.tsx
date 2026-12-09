'use client';

import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, RefreshCw, Star } from 'lucide-react';
import type {
  AnalyticsBarItem,
  AnalyticsRange,
  ClinicianAnalyticsDTO,
} from '@/modules/clinician/analytics';

const RANGE_OPTIONS: Array<{ key: AnalyticsRange; label: string }> = [
  { key: '30d', label: 'Son 30 gün' },
  { key: '90d', label: 'Son 90 gün' },
  { key: 'all', label: 'Bütün dövr' },
];

function BarBreakdownCard({
  title,
  subtitle,
  items,
  emptyLabel,
  barToneClass = 'bg-primary',
  testId,
}: {
  title: string;
  subtitle: string;
  items: AnalyticsBarItem[];
  emptyLabel: string;
  barToneClass?: string;
  testId: string;
}) {
  const maxCount = items.reduce((max, item) => Math.max(max, item.count), 0);

  return (
    <section
      data-testid={testId}
      className="flex flex-col rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5"
    >
      <div className="border-b border-hairline pb-3">
        <h3 className="font-serif text-lg font-medium text-ink">{title}</h3>
        <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
      </div>

      {items.length === 0 || maxCount === 0 ? (
        <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-ink-muted">
          {emptyLabel}
        </div>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {items.map((item) => {
            const widthPct =
              maxCount > 0
                ? Math.max(item.count > 0 ? 6 : 0, Math.round((item.count / maxCount) * 100))
                : 0;
            return (
              <li key={item.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-ink">{item.label}</span>
                  <span className="shrink-0 font-mono text-xs text-ink-secondary tabular-nums">
                    {item.count} · {item.percentage}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barToneClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function AnalyticsTab() {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [data, setData] = useState<ClinicianAnalyticsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/clinician/analytics?range=${range}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = (await res.json()) as {
          ok: boolean;
          message?: string;
          data?: ClinicianAnalyticsDTO;
        };
        if (!res.ok || !json.ok || !json.data) {
          throw new Error(json.message ?? 'Statistika məlumatları yüklənə bilmədi.');
        }
        return json.data;
      })
      .then((payload) => {
        if (!cancelled) {
          setError(null);
          setData(payload);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Şəbəkə xətası baş verdi.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [range, reloadTick]);

  const handleSelectRange = (nextRange: AnalyticsRange) => {
    if (nextRange === range) return;
    setLoading(true);
    setError(null);
    setRange(nextRange);
  };

  const handleRefresh = () => {
    setLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  };

  return (
    <div data-testid="analytics-tab-panel" className="space-y-6">
      {/* Header & Range Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-medium text-ink">Klinika statistikası</h2>
          </div>
          <p className="mt-0.5 text-sm text-ink-secondary">
            Qəbul müraciətləri, regional tələbat və pasiyent məmnuniyyəti üzrə ümumi göstəricilər.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Tarix aralığı"
            className="inline-flex rounded-[var(--radius-md)] border border-hairline bg-canvas p-0.5"
          >
            {RANGE_OPTIONS.map((opt) => {
              const isSelected = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`analytics-range-${opt.key}`}
                  onClick={() => handleSelectRange(opt.key)}
                  className={
                    isSelected
                      ? 'min-h-[38px] cursor-pointer rounded-[var(--radius-sm)] bg-primary-subtle px-3 text-xs font-semibold text-primary'
                      : 'min-h-[38px] cursor-pointer px-3 text-xs font-medium text-ink-secondary hover:text-ink'
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            aria-label="Məlumatları yenilə"
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Yenilə</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="clinical-shimmer h-28 rounded-[var(--radius-lg)] border border-hairline"
            />
          ))}
        </div>
      ) : data ? (
        <>
          {/* Summary Metric Cards */}
          <div
            data-testid="analytics-summary-grid"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
              <p className="text-xs font-medium text-ink-muted">Ümumi müraciət</p>
              <p
                data-testid="analytics-total-requests"
                className="mt-2 font-serif text-3xl font-medium text-ink tabular-nums"
              >
                {data.summary.totalRequests}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">Seçilmiş dövr üzrə</p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
              <p className="text-xs font-medium text-ink-muted">Təsdiq və tamamlanma</p>
              <p className="mt-2 font-serif text-3xl font-medium text-primary tabular-nums">
                {data.summary.confirmedOrCompletedRate}%
              </p>
              <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                {data.summary.confirmedOrCompletedCount} müraciət
              </p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
              <p className="text-xs font-medium text-ink-muted">İştirak təsdiqi</p>
              <p className="mt-2 font-serif text-3xl font-medium text-success-fg tabular-nums">
                {data.summary.attendanceConfirmedCount}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">Gələcəyini təsdiqləyən</p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
              <p className="text-xs font-medium text-ink-muted">Təkrar pasiyent</p>
              <p className="mt-2 font-serif text-3xl font-medium text-ink tabular-nums">
                {data.summary.returningPatientCount}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">İki və daha çox müraciət</p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
              <p className="text-xs font-medium text-ink-muted">Ön foto və hesabat</p>
              <p className="mt-2 font-serif text-3xl font-medium text-primary tabular-nums">
                {data.summary.attachmentUploadRate}%
              </p>
              <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                {data.summary.attachmentUploadCount} göndəriş
              </p>
            </div>
          </div>

          {/* Breakdown Grid */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <BarBreakdownCard
              testId="analytics-location-breakdown"
              title="Məkan və qəbul formatı"
              subtitle="Bakı əsas klinika, regional qəbullar və onlayn konsultasiyalar."
              items={data.byLocationFormat}
              emptyLabel="Bu dövr üçün qəbul müraciəti qeydə alınmayıb."
            />

            <BarBreakdownCard
              testId="analytics-status-breakdown"
              title="Müraciət statusları"
              subtitle="Qəbul müraciətlərinin cari icra vəziyyəti."
              items={data.byStatus}
              emptyLabel="Bu dövr üçün status məlumatı yoxdur."
              barToneClass="bg-anchor"
            />

            <BarBreakdownCard
              testId="analytics-specialty-breakdown"
              title="Ən çox seçilən ixtisaslar"
              subtitle="Pasiyentlərin ən sıx müraciət etdiyi klinik istiqamətlər."
              items={data.topSpecialties}
              emptyLabel="Bu dövr üçün ixtisas bölgüsü hələ formalaşmayıb."
            />

            <BarBreakdownCard
              testId="analytics-waitlist-breakdown"
              title="Regional gözləmə tələbatı"
              subtitle="Növbəti səfər tarixləri üçün şəhərlər üzrə qeydiyyat sayı."
              items={data.waitlistByCity}
              emptyLabel="Bu dövr üçün regional gözləmə qeydiyyatı yoxdur."
              barToneClass="bg-warning-fg"
            />
          </div>

          {/* Reviews Summary Card */}
          <section
            data-testid="analytics-reviews-card"
            className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-lg font-medium text-ink">
                  Təsdiqlənmiş pasiyent rəyləri
                </h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Saytda dərc olunmuş rəylərin orta qiyməti və təsdiq növbəsi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2">
                  <Star className="h-5 w-5 fill-warning-fg text-warning-fg" aria-hidden="true" />
                  <span className="font-serif text-3xl font-medium text-ink tabular-nums">
                    {data.reviews.averageRating !== null
                      ? data.reviews.averageRating.toFixed(1)
                      : '—'}
                  </span>
                  <span className="text-xs text-ink-muted">/ 5.0</span>
                </div>

                <div className="h-8 w-px bg-hairline" aria-hidden="true" />

                <div className="text-xs">
                  <p className="text-ink-muted">Dərc olunmuş</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                    {data.reviews.publishedCount}
                  </p>
                </div>

                <div className="text-xs">
                  <p className="text-ink-muted">Təsdiqlənmiş qəbul rəyi</p>
                  <p className="mt-0.5 flex items-center gap-1 font-mono text-sm font-semibold text-success-fg tabular-nums">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {data.reviews.verifiedVisitCount}
                  </p>
                </div>

                <div className="text-xs">
                  <p className="text-ink-muted">Təsdiq gözləyən</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-warning-fg tabular-nums">
                    {data.reviews.pendingApprovalCount}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
