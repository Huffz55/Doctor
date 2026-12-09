'use client';

import { useState } from 'react';
import { Check, Eye, EyeOff, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type { ClinicianReviewDTO, ClinicianSpecialtyOptionDTO } from '@/modules/clinician';

interface ReviewsManagerTabProps {
  reviews: ClinicianReviewDTO[];
  specialties: ClinicianSpecialtyOptionDTO[];
  onReviewsChanged: (next: ClinicianReviewDTO[]) => void;
}

interface ReviewFormState {
  id: string | null;
  authorDisplayName: string;
  specialtyId: string;
  rating: number;
  quoteAz: string;
  quoteRu: string;
  quoteEn: string;
  source: 'google' | 'clinic_verified' | 'instagram' | 'direct';
  reviewedAt: string;
  isPublished: boolean;
}

const SOURCE_LABELS: Record<string, string> = {
  google: 'Google',
  clinic_verified: 'Təsdiqlənmiş klinika rəyi',
  clinician: 'Klinika rəyi',
  patient_invite: 'Pasiyent dəvəti',
  instagram: 'Instagram',
  direct: 'Birbaşa müraciət',
};

function createEmptyReviewForm(): ReviewFormState {
  return {
    id: null,
    authorDisplayName: '',
    specialtyId: '',
    rating: 5,
    quoteAz: '',
    quoteRu: '',
    quoteEn: '',
    source: 'google',
    reviewedAt: new Date().toISOString().slice(0, 10),
    isPublished: true,
  };
}

export function ReviewsManagerTab({
  reviews,
  specialties,
  onReviewsChanged,
}: ReviewsManagerTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ReviewFormState>(createEmptyReviewForm);
  const [lang, setLang] = useState<'az' | 'ru' | 'en'>('az');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setForm(createEmptyReviewForm());
    setLang('az');
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (item: ClinicianReviewDTO) => {
    setForm({
      id: item.id,
      authorDisplayName: item.authorDisplayName,
      specialtyId: item.specialtyId ?? '',
      rating: item.rating,
      quoteAz: item.quoteAz,
      quoteRu: item.quoteRu,
      quoteEn: item.quoteEn,
      source:
        item.source === 'google' || item.source === 'instagram' || item.source === 'direct'
          ? item.source
          : 'clinic_verified',
      reviewedAt: item.reviewedAt,
      isPublished: item.isPublished,
    });
    setLang('az');
    setError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const isEdit = Boolean(form.id);
      const res = await fetch(
        isEdit ? `/api/clinician/reviews/${form.id}` : '/api/clinician/reviews',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            authorDisplayName: form.authorDisplayName.trim(),
            specialtyId: form.specialtyId || null,
            rating: form.rating,
            quoteAz: form.quoteAz.trim(),
            quoteRu: form.quoteRu.trim() || undefined,
            quoteEn: form.quoteEn.trim() || undefined,
            source: form.source,
            reviewedAt: form.reviewedAt,
            isPublished: form.isPublished,
          }),
        }
      );

      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianReviewDTO;
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Pasiyent rəyi saxlanıla bilmədi.');
        return;
      }

      const saved = json.data;
      onReviewsChanged(
        isEdit ? reviews.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...reviews]
      );
      setFormOpen(false);
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item: ClinicianReviewDTO) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/reviews/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !item.isPublished }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianReviewDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Status yenilənə bilmədi.');
        return;
      }
      onReviewsChanged(reviews.map((r) => (r.id === item.id ? json.data! : r)));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ClinicianReviewDTO) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/reviews/${item.id}`, { method: 'DELETE' });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Rəy silinə bilmədi.');
        return;
      }
      onReviewsChanged(reviews.filter((r) => r.id !== item.id));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingPatientReviews = reviews.filter(
    (item) => !item.isPublished && (item.source === 'patient_invite' || item.isVerifiedVisit)
  );
  const regularReviews = reviews.filter(
    (item) => item.isPublished || (item.source !== 'patient_invite' && !item.isVerifiedVisit)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-medium text-ink">Pasiyent rəyləri</h2>
          <p className="text-sm text-ink-secondary">
            Dərc olunan rəylər əsas səhifədəki Pasiyent rəyləri bölməsində dərhal görünür.
          </p>
        </div>

        <Button type="button" onClick={openCreate} data-testid="new-review-btn">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Yeni rəy əlavə et</span>
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
        >
          {error}
        </div>
      )}

      {pendingPatientReviews.length > 0 && (
        <div
          data-testid="pending-reviews-queue"
          className="overflow-hidden rounded-[var(--radius-lg)] border border-primary/40 bg-primary-subtle/50"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary-border bg-primary-subtle px-5 py-3.5">
            <div className="flex items-center gap-2">
              <h3 className="font-serif text-lg font-medium text-ink">Təsdiq gözləyən rəylər</h3>
              <Badge variant="primary">{pendingPatientReviews.length}</Badge>
            </div>
            <span className="text-xs text-ink-secondary">
              Yayımlandıqdan sonra əsas səhifədə dərhal görünəcək
            </span>
          </div>
          <div className="divide-y divide-primary-border bg-canvas">
            {pendingPatientReviews.map((item) => (
              <div
                key={item.id}
                data-testid={`pending-review-${item.id}`}
                className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
              >
                <div className="max-w-3xl space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-medium text-ink">
                      {item.authorDisplayName}
                    </span>
                    <span
                      className="inline-flex items-center gap-0.5 text-primary"
                      aria-hidden="true"
                    >
                      {Array.from({ length: item.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3.5 w-3.5 fill-primary" />
                      ))}
                    </span>
                    <Badge variant="warning">Təsdiq gözləyir</Badge>
                    {item.isVerifiedVisit && <Badge variant="success">Təsdiqlənmiş qəbul</Badge>}
                    {item.specialtyTitle && <Badge variant="primary">{item.specialtyTitle}</Badge>}
                  </div>
                  <p className="text-sm leading-relaxed text-ink-secondary">{item.quoteAz}</p>
                  <p className="font-mono text-xs text-ink-muted tabular-nums">
                    {item.reviewedAt} · {SOURCE_LABELS[item.source] ?? item.source}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    data-testid={`approve-review-${item.id}`}
                    onClick={() => handleTogglePublish(item)}
                    disabled={busyId === item.id}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Yayımla</span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    data-testid={`delete-pending-review-${item.id}`}
                    onClick={() => handleDelete(item)}
                    disabled={busyId === item.id}
                    className="text-danger-fg hover:border-danger-fg hover:bg-danger-bg"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sil</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSave}
          data-testid="review-editor-form"
          className="space-y-4 rounded-[var(--radius-lg)] border border-primary/30 bg-canvas p-5"
        >
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <h3 className="font-serif text-xl font-medium text-ink">
              {form.id ? 'Rəyi redaktə et' : 'Yeni pasiyent rəyi'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="cursor-pointer text-sm font-medium text-ink-secondary hover:text-ink"
            >
              Bağla
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="review-author">Pasiyent adı</Label>
              <Input
                id="review-author"
                value={form.authorDisplayName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, authorDisplayName: e.target.value }))
                }
                placeholder="Məsələn: Leyla Ə."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-specialty">İxtisas sahəsi</Label>
              <NativeSelect
                id="review-specialty"
                value={form.specialtyId}
                onChange={(e) => setForm((prev) => ({ ...prev, specialtyId: e.target.value }))}
              >
                <option value="">Ümumi dermatologiya</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-rating">Qiymətləndirmə</Label>
              <NativeSelect
                id="review-rating"
                value={String(form.rating)}
                onChange={(e) => setForm((prev) => ({ ...prev, rating: Number(e.target.value) }))}
              >
                <option value="5">5 ulduz</option>
                <option value="4">4 ulduz</option>
                <option value="3">3 ulduz</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-date">Rəy tarixi</Label>
              <Input
                id="review-date"
                type="date"
                value={form.reviewedAt}
                onChange={(e) => setForm((prev) => ({ ...prev, reviewedAt: e.target.value }))}
                className="font-mono text-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="review-quote">Rəy mətni</Label>
              <div className="inline-flex rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-0.5">
                {(['az', 'ru', 'en'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={
                      lang === code
                        ? 'cursor-pointer rounded-[var(--radius-sm)] bg-canvas px-3 py-1 text-xs font-semibold text-ink'
                        : 'cursor-pointer px-3 py-1 text-xs font-medium text-ink-secondary'
                    }
                  >
                    {code === 'az' ? 'Azərbaycan' : code === 'ru' ? 'Русский' : 'English'}
                  </button>
                ))}
              </div>
            </div>

            <Textarea
              id="review-quote"
              rows={3}
              value={lang === 'az' ? form.quoteAz : lang === 'ru' ? form.quoteRu : form.quoteEn}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) =>
                  lang === 'az'
                    ? { ...prev, quoteAz: value }
                    : lang === 'ru'
                      ? { ...prev, quoteRu: value }
                      : { ...prev, quoteEn: value }
                );
              }}
              placeholder="Pasiyentin müayinə və müalicə təcrübəsi haqqında rəyi..."
              required={lang === 'az'}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <Checkbox
                checked={form.isPublished}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, isPublished: checked === true }))
                }
              />
              <span>Əsas səhifədə dərc et</span>
            </label>

            <div className="flex items-center gap-3">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
                Ləğv et
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saxlanılır...' : form.id ? 'Dəyişiklikləri saxla' : 'Rəyi əlavə et'}
              </Button>
            </div>
          </div>
        </form>
      )}

      <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
        {regularReviews.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            Hələ pasiyent rəyi əlavə edilməyib.
          </div>
        ) : (
          regularReviews.map((item) => (
            <div
              key={item.id}
              data-testid={`clinician-review-${item.id}`}
              className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
            >
              <div className="max-w-3xl space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif text-lg font-medium text-ink">
                    {item.authorDisplayName}
                  </span>
                  <span
                    className="inline-flex items-center gap-0.5 text-primary"
                    aria-hidden="true"
                  >
                    {Array.from({ length: item.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-primary" />
                    ))}
                  </span>
                  <Badge variant={item.isPublished ? 'success' : 'neutral'}>
                    {item.isPublished ? 'Dərc edilib' : 'Gizli'}
                  </Badge>
                  {item.isVerifiedVisit && <Badge variant="primary">Təsdiqlənmiş qəbul</Badge>}
                  {item.specialtyTitle && <Badge variant="primary">{item.specialtyTitle}</Badge>}
                </div>
                <p className="text-sm leading-relaxed text-ink-secondary">{item.quoteAz}</p>
                <p className="font-mono text-xs text-ink-muted tabular-nums">
                  {item.reviewedAt} · {SOURCE_LABELS[item.source] ?? item.source}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openEdit(item)}
                  disabled={busyId === item.id}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Redaktə et</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleTogglePublish(item)}
                  disabled={busyId === item.id}
                >
                  {item.isPublished ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Gizlət</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Dərc et</span>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleDelete(item)}
                  disabled={busyId === item.id}
                  className="text-danger-fg hover:border-danger-fg hover:bg-danger-bg"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sil</span>
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
