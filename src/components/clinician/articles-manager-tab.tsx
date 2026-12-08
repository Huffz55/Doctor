'use client';

import { useState } from 'react';
import { Check, ExternalLink, Eye, EyeOff, Languages, Pencil, Plus, Trash2 } from 'lucide-react';
import { MarkdownProse } from '@/components/showcase/markdown-prose';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { ClinicianArticleDTO, ClinicianSpecialtyOptionDTO } from '@/modules/clinician';
import { slugifyAz } from '@/modules/clinician/slugify';

const COVER_OPTIONS = [
  { url: '/media/pilot/guide-dermoscopy.jpg', label: 'Dermatoskopiya' },
  { url: '/media/pilot/guide-psoriasis.jpg', label: 'Klinik müalicə' },
  { url: '/media/pilot/guide-acne.jpg', label: 'Akne və dəri qulluğu' },
] as const;

type EditorLang = 'az' | 'ru' | 'en';

const LANG_TABS: Array<{ key: EditorLang; label: string }> = [
  { key: 'az', label: 'Azərbaycan' },
  { key: 'ru', label: 'Русский' },
  { key: 'en', label: 'English' },
];

interface ArticlesManagerTabProps {
  articles: ClinicianArticleDTO[];
  specialties: ClinicianSpecialtyOptionDTO[];
  onArticlesChanged: (nextArticles: ClinicianArticleDTO[]) => void;
}

interface ArticleFormState {
  id: string | null;
  titleAz: string;
  titleRu: string;
  titleEn: string;
  slug: string;
  slugEditedManually: boolean;
  specialtyId: string;
  excerptAz: string;
  excerptRu: string;
  excerptEn: string;
  bodyMarkdownAz: string;
  bodyMarkdownRu: string;
  bodyMarkdownEn: string;
  coverImageUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
}

const EMPTY_FORM: ArticleFormState = {
  id: null,
  titleAz: '',
  titleRu: '',
  titleEn: '',
  slug: '',
  slugEditedManually: false,
  specialtyId: '',
  excerptAz: '',
  excerptRu: '',
  excerptEn: '',
  bodyMarkdownAz: '',
  bodyMarkdownRu: '',
  bodyMarkdownEn: '',
  coverImageUrl: '/media/pilot/guide-dermoscopy.jpg',
  isFeatured: true,
  isPublished: true,
};

export function ArticlesManagerTab({
  articles,
  specialties,
  onArticlesChanged,
}: ArticlesManagerTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ArticleFormState>(EMPTY_FORM);
  const [activeLang, setActiveLang] = useState<EditorLang>('az');
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translationNotice, setTranslationNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openCreateForm = () => {
    setForm(EMPTY_FORM);
    setActiveLang('az');
    setEditorMode('write');
    setTranslationNotice(null);
    setError(null);
    setFormOpen(true);
  };

  const openEditForm = (article: ClinicianArticleDTO) => {
    setForm({
      id: article.id,
      titleAz: article.titleAz,
      titleRu: article.titleRu,
      titleEn: article.titleEn,
      slug: article.slug,
      slugEditedManually: true,
      specialtyId: article.specialtyId ?? '',
      excerptAz: article.excerptAz,
      excerptRu: article.excerptRu,
      excerptEn: article.excerptEn,
      bodyMarkdownAz: article.bodyMarkdownAz,
      bodyMarkdownRu: article.bodyMarkdownRu,
      bodyMarkdownEn: article.bodyMarkdownEn,
      coverImageUrl: article.coverImageUrl ?? '',
      isFeatured: article.isFeatured,
      isPublished: article.isPublished,
    });
    setActiveLang('az');
    setEditorMode('write');
    setTranslationNotice(null);
    setError(null);
    setFormOpen(true);
  };

  const handleTranslate = async () => {
    setError(null);
    setTranslationNotice(null);

    if (
      form.titleAz.trim().length < 3 ||
      form.excerptAz.trim().length < 10 ||
      form.bodyMarkdownAz.trim().length < 20
    ) {
      setError(
        'Tərcümə etmək üçün əvvəlcə Azərbaycan dilində başlıq, qısa xülasə və məqalə mətni daxil edin.'
      );
      return;
    }

    setTranslating(true);
    try {
      const res = await fetch('/api/clinician/articles/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleAz: form.titleAz.trim(),
          excerptAz: form.excerptAz.trim(),
          bodyMarkdownAz: form.bodyMarkdownAz.trim(),
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: {
          ru: { title: string; excerpt: string; bodyMarkdown: string };
          en: { title: string; excerpt: string; bodyMarkdown: string };
        };
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Tərcümə hazırlana bilmədi.');
        return;
      }

      setForm((prev) => ({
        ...prev,
        titleRu: json.data!.ru.title,
        excerptRu: json.data!.ru.excerpt,
        bodyMarkdownRu: json.data!.ru.bodyMarkdown,
        titleEn: json.data!.en.title,
        excerptEn: json.data!.en.excerpt,
        bodyMarkdownEn: json.data!.en.bodyMarkdown,
      }));
      setTranslationNotice(
        'Rus və ingilis qaralamaları hazırlandı. Yuxarıdakı dil bölmələrindən yoxlayıb dərc edə bilərsiniz.'
      );
    } catch {
      setError('Tərcümə zamanı şəbəkə xətası baş verdi.');
    } finally {
      setTranslating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const payload = {
      titleAz: form.titleAz.trim(),
      titleRu: form.titleRu.trim() || undefined,
      titleEn: form.titleEn.trim() || undefined,
      slug: form.slug.trim(),
      specialtyId: form.specialtyId || null,
      excerptAz: form.excerptAz.trim(),
      excerptRu: form.excerptRu.trim() || undefined,
      excerptEn: form.excerptEn.trim() || undefined,
      bodyMarkdownAz: form.bodyMarkdownAz.trim(),
      bodyMarkdownRu: form.bodyMarkdownRu.trim() || undefined,
      bodyMarkdownEn: form.bodyMarkdownEn.trim() || undefined,
      coverImageUrl: form.coverImageUrl || null,
      isFeatured: form.isFeatured,
      isPublished: form.isPublished,
    };

    try {
      const isEdit = Boolean(form.id);
      const url = isEdit ? `/api/clinician/articles/${form.id}` : '/api/clinician/articles';
      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianArticleDTO;
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Məqalə yadda saxlanıla bilmədi.');
        return;
      }

      const saved = json.data;
      const next = isEdit
        ? articles.map((a) => (a.id === saved.id ? saved : a))
        : [saved, ...articles];

      onArticlesChanged(next);
      setFormOpen(false);
      setForm(EMPTY_FORM);
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (article: ClinicianArticleDTO) => {
    setBusyId(article.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/articles/${article.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !article.isPublished }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianArticleDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Status dəyişdirilə bilmədi.');
        return;
      }
      onArticlesChanged(articles.map((a) => (a.id === article.id ? json.data! : a)));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (article: ClinicianArticleDTO) => {
    setBusyId(article.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/articles/${article.id}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Məqalə silinə bilmədi.');
        return;
      }
      onArticlesChanged(articles.filter((a) => a.id !== article.id));
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setBusyId(null);
    }
  };

  const currentTitle =
    activeLang === 'az' ? form.titleAz : activeLang === 'ru' ? form.titleRu : form.titleEn;
  const currentExcerpt =
    activeLang === 'az' ? form.excerptAz : activeLang === 'ru' ? form.excerptRu : form.excerptEn;
  const currentBody =
    activeLang === 'az'
      ? form.bodyMarkdownAz
      : activeLang === 'ru'
        ? form.bodyMarkdownRu
        : form.bodyMarkdownEn;

  const setCurrentTitle = (val: string) => {
    if (activeLang === 'az') {
      setForm((prev) => ({
        ...prev,
        titleAz: val,
        slug: prev.slugEditedManually ? prev.slug : slugifyAz(val),
      }));
    } else if (activeLang === 'ru') {
      setForm((prev) => ({ ...prev, titleRu: val }));
    } else {
      setForm((prev) => ({ ...prev, titleEn: val }));
    }
  };

  const setCurrentExcerpt = (val: string) => {
    if (activeLang === 'az') {
      setForm((prev) => ({ ...prev, excerptAz: val }));
    } else if (activeLang === 'ru') {
      setForm((prev) => ({ ...prev, excerptRu: val }));
    } else {
      setForm((prev) => ({ ...prev, excerptEn: val }));
    }
  };

  const setCurrentBody = (val: string) => {
    if (activeLang === 'az') {
      setForm((prev) => ({ ...prev, bodyMarkdownAz: val }));
    } else if (activeLang === 'ru') {
      setForm((prev) => ({ ...prev, bodyMarkdownRu: val }));
    } else {
      setForm((prev) => ({ ...prev, bodyMarkdownEn: val }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-medium text-ink">Bloq və tibbi məqalələr</h2>
          <p className="text-sm text-ink-secondary">
            Dərc edilən məqalələr dərhal əsas səhifədə və Bloq bölməsində yayımlanır.
          </p>
        </div>

        <Button type="button" onClick={openCreateForm}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Yeni məqalə</span>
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

      {/* Create / Edit Article Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-[var(--radius-lg)] border border-primary/30 bg-canvas p-5"
          data-testid="article-editor-form"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
            <h3 className="font-serif text-xl font-medium text-ink">
              {form.id ? 'Məqaləni redaktə et' : 'Yeni məqalə yarat'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="cursor-pointer text-sm font-medium text-ink-secondary hover:text-ink"
            >
              Bağla
            </button>
          </div>

          {/* Language Switcher + One-Click Translation */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/60 p-3">
            <div
              role="tablist"
              aria-label="Məqalə dili"
              className="inline-flex rounded-[var(--radius-md)] border border-hairline bg-canvas p-0.5"
            >
              {LANG_TABS.map((item) => {
                const isSelected = activeLang === item.key;
                const hasContent =
                  item.key === 'az'
                    ? Boolean(form.titleAz.trim())
                    : item.key === 'ru'
                      ? Boolean(form.titleRu.trim())
                      : Boolean(form.titleEn.trim());
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveLang(item.key)}
                    className={
                      isSelected
                        ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] bg-primary-subtle px-3 py-1.5 text-xs font-semibold text-primary'
                        : 'inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink'
                    }
                  >
                    <span>{item.label}</span>
                    {hasContent && item.key !== 'az' && (
                      <Check className="h-3 w-3 text-success-fg" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleTranslate}
              disabled={translating}
              data-testid="translate-article-btn"
            >
              <Languages className="h-4 w-4" aria-hidden="true" />
              <span>
                {translating ? 'Tərcümə hazırlanır...' : 'Rus və ingilis dillərinə tərcümə et'}
              </span>
            </Button>
          </div>

          {translationNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-[var(--radius-md)] border border-success-fg/25 bg-success-bg px-3.5 py-2.5 text-xs font-medium text-success-fg"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{translationNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="article-title">Məqalə başlığı</Label>
              <Input
                id="article-title"
                value={currentTitle}
                onChange={(e) => setCurrentTitle(e.target.value)}
                placeholder={
                  activeLang === 'az'
                    ? 'Məsələn: Qış aylarında dəri quruluğuna qarşı qulluq'
                    : activeLang === 'ru'
                      ? 'Заголовок статьи на русском языке'
                      : 'Article title in English'
                }
                required={activeLang === 'az'}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="article-slug">Səhifə ünvanı</Label>
              <Input
                id="article-slug"
                className="font-mono text-sm"
                value={form.slug}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    slug: e.target.value.toLowerCase(),
                    slugEditedManually: true,
                  }))
                }
                placeholder="qis-aylarinda-deri-qurulugu"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="article-specialty">İxtisas sahəsi</Label>
              <NativeSelect
                id="article-specialty"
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
              <Label>Üz qabığı şəkli</Label>
              <div className="grid grid-cols-3 gap-2">
                {COVER_OPTIONS.map((opt) => (
                  <button
                    key={opt.url}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, coverImageUrl: opt.url }))}
                    className={
                      form.coverImageUrl === opt.url
                        ? 'cursor-pointer rounded-[var(--radius-md)] border-2 border-primary bg-primary-subtle px-2.5 py-2 text-xs font-semibold text-primary'
                        : 'cursor-pointer rounded-[var(--radius-md)] border border-hairline bg-canvas px-2.5 py-2 text-xs font-medium text-ink-secondary hover:border-border-strong'
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="article-excerpt">Qısa xülasə</Label>
            <Textarea
              id="article-excerpt"
              rows={2}
              className="min-h-[68px]"
              value={currentExcerpt}
              onChange={(e) => setCurrentExcerpt(e.target.value)}
              placeholder={
                activeLang === 'az'
                  ? 'Məqalənin əsas məğzini izah edən 1-2 cümlə...'
                  : activeLang === 'ru'
                    ? 'Краткое описание статьи...'
                    : 'Brief summary of the article...'
              }
              required={activeLang === 'az'}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="article-body">Məqalə mətni</Label>
              <div className="inline-flex rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-0.5">
                <button
                  type="button"
                  onClick={() => setEditorMode('write')}
                  className={
                    editorMode === 'write'
                      ? 'cursor-pointer rounded-[var(--radius-sm)] bg-canvas px-3 py-1 text-xs font-semibold text-ink'
                      : 'cursor-pointer px-3 py-1 text-xs font-medium text-ink-secondary'
                  }
                >
                  Yazı
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={
                    editorMode === 'preview'
                      ? 'cursor-pointer rounded-[var(--radius-sm)] bg-canvas px-3 py-1 text-xs font-semibold text-ink'
                      : 'cursor-pointer px-3 py-1 text-xs font-medium text-ink-secondary'
                  }
                >
                  Önizləmə
                </button>
              </div>
            </div>

            {editorMode === 'write' ? (
              <Textarea
                id="article-body"
                rows={6}
                value={currentBody}
                onChange={(e) => setCurrentBody(e.target.value)}
                placeholder="### Alt başlıq&#10;Məqalə mətni... **vacib qeyd**&#10;- Bənd 1&#10;- Bənd 2"
                required={activeLang === 'az'}
              />
            ) : (
              <div className="min-h-[168px] rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/40 p-4">
                {currentBody.trim() ? (
                  <MarkdownProse content={currentBody} />
                ) : (
                  <p className="text-sm text-ink-muted">Önizləmə üçün mətn daxil edin.</p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t border-hairline pt-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <Checkbox
                checked={form.isPublished}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, isPublished: Boolean(checked) }))
                }
              />
              <span>Saytda dərc et</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <Checkbox
                checked={form.isFeatured}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, isFeatured: Boolean(checked) }))
                }
              />
              <span>Əsas səhifədə seçilmiş göstər</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Ləğv et
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Yadda saxlanılır...' : form.id ? 'Dəyişiklikləri saxla' : 'Məqaləni saxla'}
            </Button>
          </div>
        </form>
      )}

      {/* Articles List */}
      <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
        {articles.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">Hələ məqalə yoxdur.</div>
        ) : (
          articles.map((article) => (
            <div
              key={article.id}
              data-testid={`clinician-article-${article.slug}`}
              className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-lg font-medium text-ink">{article.titleAz}</h3>
                  <Badge variant={article.isPublished ? 'success' : 'neutral'}>
                    {article.isPublished ? 'Dərc edilib' : 'Qaralama'}
                  </Badge>
                  {article.specialtyTitle && (
                    <Badge variant="primary">{article.specialtyTitle}</Badge>
                  )}
                </div>
                <p className="text-xs text-ink-muted">
                  {article.publishedAt
                    ? formatHumanDate(article.publishedAt, 'az', { includeYear: true })
                    : formatHumanDate(article.createdAt, 'az', { includeYear: true })}
                  {' · '}
                  {article.readingTimeMinutes} dəq oxuma
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {article.isPublished && (
                  <a
                    href={`/guides/${article.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-[var(--radius-md)] border border-hairline px-3 text-xs font-medium text-ink-secondary hover:border-border-strong hover:text-primary"
                  >
                    <span>Bax</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openEditForm(article)}
                  disabled={busyId === article.id}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Redaktə et</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleTogglePublish(article)}
                  disabled={busyId === article.id}
                >
                  {article.isPublished ? (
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
                  onClick={() => handleDelete(article)}
                  disabled={busyId === article.id}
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
