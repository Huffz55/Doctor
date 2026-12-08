'use client';

import { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type { ClinicianCaseDTO, ClinicianSpecialtyOptionDTO } from '@/modules/clinician';

interface CasesManagerTabProps {
  cases: ClinicianCaseDTO[];
  specialties: ClinicianSpecialtyOptionDTO[];
  onCasesChanged: (next: ClinicianCaseDTO[]) => void;
}

interface UploadedDraft {
  dataBase64: string;
  mimeType: string;
  fileName: string;
  previewUrl: string;
}

interface CaseFormState {
  id: string | null;
  specialtyId: string;
  titleAz: string;
  titleRu: string;
  titleEn: string;
  clinicalContextAz: string;
  clinicalContextRu: string;
  clinicalContextEn: string;
  sessionsCount: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeUpload: UploadedDraft | null;
  afterUpload: UploadedDraft | null;
  consentConfirmed: boolean;
  isPublished: boolean;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Fayl oxuna bilmədi'));
      }
    };
    reader.onerror = () => reject(new Error('Fayl oxuna bilmədi'));
    reader.readAsDataURL(file);
  });
}

export function CasesManagerTab({ cases, specialties, onCasesChanged }: CasesManagerTabProps) {
  const defaultSpecialtyId = specialties[0]?.id ?? '';

  const createEmptyForm = (): CaseFormState => ({
    id: null,
    specialtyId: defaultSpecialtyId,
    titleAz: '',
    titleRu: '',
    titleEn: '',
    clinicalContextAz: '',
    clinicalContextRu: '',
    clinicalContextEn: '',
    sessionsCount: '3',
    beforeImageUrl: '',
    afterImageUrl: '',
    beforeUpload: null,
    afterUpload: null,
    consentConfirmed: false,
    isPublished: false,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CaseFormState>(createEmptyForm);
  const [lang, setLang] = useState<'az' | 'ru' | 'en'>('az');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setForm(createEmptyForm());
    setLang('az');
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (item: ClinicianCaseDTO) => {
    setForm({
      id: item.id,
      specialtyId: item.specialtyId,
      titleAz: item.titleAz,
      titleRu: item.titleRu,
      titleEn: item.titleEn,
      clinicalContextAz: item.clinicalContextAz,
      clinicalContextRu: item.clinicalContextRu,
      clinicalContextEn: item.clinicalContextEn,
      sessionsCount: item.sessionsCount ? String(item.sessionsCount) : '',
      beforeImageUrl: item.beforeImageUrl,
      afterImageUrl: item.afterImageUrl,
      beforeUpload: null,
      afterUpload: null,
      consentConfirmed: item.consentConfirmed,
      isPublished: item.isPublished,
    });
    setLang('az');
    setError(null);
    setFormOpen(true);
  };

  const handleFileChange = async (side: 'before' | 'after', file: File | null) => {
    if (!file) return;
    setError(null);
    if (file.size > 3 * 1024 * 1024) {
      setError('Şəkil ölçüsü 3 MB həddini aşmamalıdır.');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const draft: UploadedDraft = {
        dataBase64: dataUrl,
        mimeType: file.type,
        fileName: file.name,
        previewUrl: dataUrl,
      };
      setForm((prev) =>
        side === 'before' ? { ...prev, beforeUpload: draft } : { ...prev, afterUpload: draft }
      );
    } catch {
      setError('Şəkil oxuna bilmədi.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.isPublished && !form.consentConfirmed) {
      setError('Nəticəni dərc etmək üçün pasiyentin yazılı razılığı təsdiqlənməlidir.');
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const payload: Record<string, unknown> = {
        specialtyId: form.specialtyId,
        titleAz: form.titleAz.trim(),
        titleRu: form.titleRu.trim() || undefined,
        titleEn: form.titleEn.trim() || undefined,
        clinicalContextAz: form.clinicalContextAz.trim(),
        clinicalContextRu: form.clinicalContextRu.trim() || undefined,
        clinicalContextEn: form.clinicalContextEn.trim() || undefined,
        sessionsCount: form.sessionsCount ? Number(form.sessionsCount) : null,
        consentConfirmed: form.consentConfirmed,
        isPublished: form.isPublished,
      };

      if (form.beforeUpload) {
        payload.beforeImageUpload = {
          dataBase64: form.beforeUpload.dataBase64,
          mimeType: form.beforeUpload.mimeType,
        };
      } else if (form.beforeImageUrl) {
        payload.beforeImageUrl = form.beforeImageUrl;
      }

      if (form.afterUpload) {
        payload.afterImageUpload = {
          dataBase64: form.afterUpload.dataBase64,
          mimeType: form.afterUpload.mimeType,
        };
      } else if (form.afterImageUrl) {
        payload.afterImageUrl = form.afterImageUrl;
      }

      const res = await fetch(isEdit ? `/api/clinician/cases/${form.id}` : '/api/clinician/cases', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianCaseDTO;
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Müalicə nəticəsi yadda saxlanıla bilmədi.');
        return;
      }

      const saved = json.data;
      onCasesChanged(
        isEdit ? cases.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...cases]
      );
      setFormOpen(false);
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item: ClinicianCaseDTO) => {
    if (!item.isPublished && !item.consentConfirmed) {
      setError('Dərc etməzdən əvvəl redaktə bölməsində pasiyentin yazılı razılığını təsdiqləyin.');
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/cases/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !item.isPublished }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianCaseDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Status yenilənə bilmədi.');
        return;
      }
      onCasesChanged(cases.map((c) => (c.id === item.id ? json.data! : c)));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ClinicianCaseDTO) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/cases/${item.id}`, { method: 'DELETE' });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Nəticə silinə bilmədi.');
        return;
      }
      onCasesChanged(cases.filter((c) => c.id !== item.id));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-medium text-ink">Müalicə nəticələri</h2>
          <p className="text-sm text-ink-secondary">
            Əvvəl və sonra klinik nümunələri yalnız pasiyentin yazılı razılığı təsdiqləndikdə dərc
            edilə bilər.
          </p>
        </div>

        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Yeni nəticə əlavə et</span>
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

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-[var(--radius-lg)] border border-primary/30 bg-canvas p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
            <h3 className="font-serif text-xl font-medium text-ink">
              {form.id ? 'Müalicə nəticəsini redaktə et' : 'Yeni müalicə nəticəsi'}
            </h3>
            <div className="flex items-center gap-3">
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
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="cursor-pointer text-sm font-medium text-ink-secondary hover:text-ink"
              >
                Bağla
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="case-title">Klinik başlıq</Label>
              <Input
                id="case-title"
                value={lang === 'az' ? form.titleAz : lang === 'ru' ? form.titleRu : form.titleEn}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((prev) =>
                    lang === 'az'
                      ? { ...prev, titleAz: value }
                      : lang === 'ru'
                        ? { ...prev, titleRu: value }
                        : { ...prev, titleEn: value }
                  );
                }}
                placeholder="Məsələn: Postakne çapıqlarının fraksional lazer korreksiyası"
                required={lang === 'az'}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="case-specialty">İxtisas</Label>
                <NativeSelect
                  id="case-specialty"
                  value={form.specialtyId}
                  onChange={(e) => setForm((prev) => ({ ...prev, specialtyId: e.target.value }))}
                  required
                >
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="case-sessions">Seans sayı</Label>
                <Input
                  id="case-sessions"
                  type="number"
                  min={1}
                  max={30}
                  value={form.sessionsCount}
                  onChange={(e) => setForm((prev) => ({ ...prev, sessionsCount: e.target.value }))}
                  className="font-mono text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="case-context">Klinik protokol təsviri</Label>
            <Textarea
              id="case-context"
              rows={2}
              value={
                lang === 'az'
                  ? form.clinicalContextAz
                  : lang === 'ru'
                    ? form.clinicalContextRu
                    : form.clinicalContextEn
              }
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) =>
                  lang === 'az'
                    ? { ...prev, clinicalContextAz: value }
                    : lang === 'ru'
                      ? { ...prev, clinicalContextRu: value }
                      : { ...prev, clinicalContextEn: value }
                );
              }}
              placeholder="Seans sayı, intervallar və tətbiq olunan dəstəkləyici qulluq haqqında qısa məlumat..."
              required={lang === 'az'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/50 p-4">
              <Label htmlFor="case-before-file">Əvvəl şəkli</Label>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-3 text-sm font-medium text-primary hover:bg-primary-subtle">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{form.beforeUpload ? form.beforeUpload.fileName : 'Şəkil yüklə'}</span>
                <input
                  id="case-before-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => handleFileChange('before', e.target.files?.[0] ?? null)}
                />
              </label>
              {(form.beforeUpload?.previewUrl || form.beforeImageUrl) && (
                <p className="truncate text-xs text-ink-muted">
                  Hazır görüntü seçilib · JPEG, PNG və ya WebP
                </p>
              )}
            </div>

            <div className="space-y-2 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/50 p-4">
              <Label htmlFor="case-after-file">Sonra şəkli</Label>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-3 text-sm font-medium text-primary hover:bg-primary-subtle">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{form.afterUpload ? form.afterUpload.fileName : 'Şəkil yüklə'}</span>
                <input
                  id="case-after-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => handleFileChange('after', e.target.files?.[0] ?? null)}
                />
              </label>
              {(form.afterUpload?.previewUrl || form.afterImageUrl) && (
                <p className="truncate text-xs text-ink-muted">
                  Hazır görüntü seçilib · JPEG, PNG və ya WebP
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/50 p-4">
            <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-ink">
              <Checkbox
                id="case-consent-confirmed"
                checked={form.consentConfirmed}
                onCheckedChange={(checked) => {
                  const ok = checked === true;
                  setForm((prev) => ({
                    ...prev,
                    consentConfirmed: ok,
                    isPublished: ok ? prev.isPublished : false,
                  }));
                }}
              />
              <span>
                Pasiyentin bu görüntülərin anonim şəkildə yayımlanması üçün yazılı razılığı alınıb
                və sənədləşdirilib.
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <Checkbox
                id="case-is-published"
                checked={form.isPublished}
                disabled={!form.consentConfirmed}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, isPublished: checked === true }))
                }
              />
              <span>Saytda dərc et</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-hairline pt-3">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Ləğv et
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saxlanılır...' : form.id ? 'Dəyişiklikləri saxla' : 'Nəticəni saxla'}
            </Button>
          </div>
        </form>
      )}

      <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
        {cases.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            Hələ müalicə nəticəsi əlavə edilməyib.
          </div>
        ) : (
          cases.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
            >
              <div className="max-w-3xl space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-lg font-medium text-ink">{item.titleAz}</h3>
                  <Badge variant={item.isPublished ? 'success' : 'neutral'}>
                    {item.isPublished ? 'Dərc edilib' : 'Qaralama'}
                  </Badge>
                  {item.specialtyTitle && <Badge variant="primary">{item.specialtyTitle}</Badge>}
                  {item.consentConfirmed && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-success-fg">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Yazılı razılıq təsdiqlənib
                    </span>
                  )}
                </div>
                <p className="text-sm text-ink-secondary">{item.clinicalContextAz}</p>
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
