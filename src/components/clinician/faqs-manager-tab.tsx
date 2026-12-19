'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, Textarea } from '@/components/ui/input';
import type { ClinicianFaqDTO } from '@/modules/clinician';

interface FaqsManagerTabProps {
  faqs: ClinicianFaqDTO[];
  onFaqsChanged: (next: ClinicianFaqDTO[]) => void;
}

interface FaqFormState {
  id: string | null;
  questionAz: string;
  questionRu: string;
  questionEn: string;
  answerAz: string;
  answerRu: string;
  answerEn: string;
  isPublished: boolean;
}

const EMPTY_FAQ_FORM: FaqFormState = {
  id: null,
  questionAz: '',
  questionRu: '',
  questionEn: '',
  answerAz: '',
  answerRu: '',
  answerEn: '',
  isPublished: true,
};

export function FaqsManagerTab({ faqs, onFaqsChanged }: FaqsManagerTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FaqFormState>(EMPTY_FAQ_FORM);
  const [lang, setLang] = useState<'az' | 'ru' | 'en'>('az');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setForm(EMPTY_FAQ_FORM);
    setLang('az');
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (item: ClinicianFaqDTO) => {
    setForm({
      id: item.id,
      questionAz: item.questionAz,
      questionRu: item.questionRu,
      questionEn: item.questionEn,
      answerAz: item.answerAz,
      answerRu: item.answerRu,
      answerEn: item.answerEn,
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
      const res = await fetch(isEdit ? `/api/clinician/faqs/${form.id}` : '/api/clinician/faqs', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionAz: form.questionAz.trim(),
          questionRu: form.questionRu.trim() || undefined,
          questionEn: form.questionEn.trim() || undefined,
          answerAz: form.answerAz.trim(),
          answerRu: form.answerRu.trim() || undefined,
          answerEn: form.answerEn.trim() || undefined,
          isPublished: form.isPublished,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianFaqDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Sual yadda saxlanıla bilmədi.');
        return;
      }

      const saved = json.data;
      const next = isEdit ? faqs.map((f) => (f.id === saved.id ? saved : f)) : [...faqs, saved];
      onFaqsChanged(next.sort((a, b) => a.sortOrder - b.sortOrder));
      setFormOpen(false);
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= faqs.length) return;
    const current = faqs[index]!;
    const neighbor = faqs[targetIndex]!;
    setBusyId(current.id);
    setError(null);

    const newCurrentOrder =
      neighbor.sortOrder === current.sortOrder ? targetIndex + 1 : neighbor.sortOrder;
    const newNeighborOrder =
      neighbor.sortOrder === current.sortOrder ? index + 1 : current.sortOrder;

    try {
      const [resA, resB] = await Promise.all([
        fetch(`/api/clinician/faqs/${current.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sortOrder: newCurrentOrder }),
        }),
        fetch(`/api/clinician/faqs/${neighbor.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sortOrder: newNeighborOrder }),
        }),
      ]);

      if (!resA.ok || !resB.ok) {
        setError('Sıralama yenilənə bilmədi.');
        return;
      }

      const updated = faqs.map((item) => {
        if (item.id === current.id) return { ...item, sortOrder: newCurrentOrder };
        if (item.id === neighbor.id) return { ...item, sortOrder: newNeighborOrder };
        return item;
      });
      onFaqsChanged([...updated].sort((a, b) => a.sortOrder - b.sortOrder));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePublish = async (item: ClinicianFaqDTO) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/faqs/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !item.isPublished }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianFaqDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Status dəyişdirilə bilmədi.');
        return;
      }
      onFaqsChanged(faqs.map((f) => (f.id === item.id ? json.data! : f)));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ClinicianFaqDTO) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/faqs/${item.id}`, { method: 'DELETE' });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Sual silinə bilmədi.');
        return;
      }
      onFaqsChanged(faqs.filter((f) => f.id !== item.id));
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
          <h2 className="font-serif text-2xl font-medium text-ink">Çox verilən suallar</h2>
          <p className="text-sm text-ink-secondary">
            Əsas səhifədə pasiyentlərin müayinə hazırlığı üçün göstərilən sual və cavablar.
          </p>
        </div>

        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Yeni sual əlavə et</span>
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
        <form onSubmit={handleSave} className="studio-surface space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
            <h3 className="font-serif text-xl font-medium text-ink">
              {form.id ? 'Sualı redaktə et' : 'Yeni sual və cavab'}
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

          <div className="space-y-1.5">
            <Label htmlFor="faq-question">Sual</Label>
            <Input
              id="faq-question"
              value={
                lang === 'az' ? form.questionAz : lang === 'ru' ? form.questionRu : form.questionEn
              }
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) =>
                  lang === 'az'
                    ? { ...prev, questionAz: value }
                    : lang === 'ru'
                      ? { ...prev, questionRu: value }
                      : { ...prev, questionEn: value }
                );
              }}
              placeholder="Məsələn: Müayinəyə gələrkən əvvəlki analizləri gətirməliyəmmi?"
              required={lang === 'az'}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="faq-answer">Cavab</Label>
            <Textarea
              id="faq-answer"
              rows={3}
              value={lang === 'az' ? form.answerAz : lang === 'ru' ? form.answerRu : form.answerEn}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) =>
                  lang === 'az'
                    ? { ...prev, answerAz: value }
                    : lang === 'ru'
                      ? { ...prev, answerRu: value }
                      : { ...prev, answerEn: value }
                );
              }}
              placeholder="Pasiyent üçün aydın, qısa və sakit cavab..."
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
              <span>Əsas səhifədə göstər</span>
            </label>

            <div className="flex items-center gap-3">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
                Ləğv et
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saxlanılır...' : form.id ? 'Dəyişiklikləri saxla' : 'Sualı saxla'}
              </Button>
            </div>
          </div>
        </form>
      )}

      <div className="studio-surface divide-y divide-hairline overflow-hidden">
        {faqs.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            Hələ sual əlavə edilməyib.
          </div>
        ) : (
          faqs.map((item, idx) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-medium text-primary tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-serif text-lg font-medium text-ink">{item.questionAz}</h3>
                  <Badge variant={item.isPublished ? 'success' : 'neutral'}>
                    {item.isPublished ? 'Görünür' : 'Gizli'}
                  </Badge>
                </div>
                <p className="text-sm leading-relaxed text-ink-secondary">{item.answerAz}</p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0 || busyId === item.id}
                  aria-label="Yuxarı qaldır"
                  className="shrink-0 rounded-xl px-2.5"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === faqs.length - 1 || busyId === item.id}
                  aria-label="Aşağı endir"
                  className="shrink-0 rounded-xl px-2.5"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openEdit(item)}
                  disabled={busyId === item.id}
                  className="shrink-0 whitespace-nowrap rounded-xl"
                >
                  <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Redaktə et</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleTogglePublish(item)}
                  disabled={busyId === item.id}
                  className="shrink-0 whitespace-nowrap rounded-xl"
                >
                  {item.isPublished ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Gizlət</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Göstər</span>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleDelete(item)}
                  disabled={busyId === item.id}
                  className="studio-tone-cancelled shrink-0 whitespace-nowrap rounded-xl"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
