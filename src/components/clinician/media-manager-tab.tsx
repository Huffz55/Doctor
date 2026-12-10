'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Eye, EyeOff, Film, ImageIcon, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type {
  ClinicMediaCategory,
  ClinicMediaType,
  ClinicianMediaItemDTO,
} from '@/modules/clinician';

interface MediaManagerTabProps {
  mediaItems: ClinicianMediaItemDTO[];
  onMediaChanged: (next: ClinicianMediaItemDTO[]) => void;
}

interface UploadedDraft {
  dataBase64: string;
  mimeType: string;
  fileName: string;
  previewUrl: string;
}

interface MediaFormState {
  id: string | null;
  mediaType: ClinicMediaType;
  category: ClinicMediaCategory;
  titleAz: string;
  titleRu: string;
  titleEn: string;
  captionAz: string;
  captionRu: string;
  captionEn: string;
  videoUrl: string;
  durationLabel: string;
  displayOrder: string;
  isPublished: boolean;
  existingImageUrl: string | null;
  imageUpload: UploadedDraft | null;
}

const CATEGORY_LABELS: Record<ClinicMediaCategory, string> = {
  doctor: 'Həkim',
  hospital: 'Klinika',
  procedure: 'Prosedurlar',
  education: 'Maarifləndirmə',
};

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

export function MediaManagerTab({ mediaItems, onMediaChanged }: MediaManagerTabProps) {
  const createEmptyForm = (mediaType: ClinicMediaType = 'photo'): MediaFormState => ({
    id: null,
    mediaType,
    category: mediaType === 'video_reel' ? 'education' : 'hospital',
    titleAz: '',
    titleRu: '',
    titleEn: '',
    captionAz: '',
    captionRu: '',
    captionEn: '',
    videoUrl: '',
    durationLabel: mediaType === 'video_reel' ? '0:45' : '',
    displayOrder: '0',
    isPublished: true,
    existingImageUrl: null,
    imageUpload: null,
  });

  const [filterType, setFilterType] = useState<'all' | ClinicMediaType>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<MediaFormState>(() => createEmptyForm('photo'));
  const [lang, setLang] = useState<'az' | 'ru' | 'en'>('az');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleItems =
    filterType === 'all' ? mediaItems : mediaItems.filter((item) => item.mediaType === filterType);

  const openCreate = (mediaType: ClinicMediaType) => {
    setForm(createEmptyForm(mediaType));
    setLang('az');
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (item: ClinicianMediaItemDTO) => {
    setForm({
      id: item.id,
      mediaType: item.mediaType,
      category: item.category,
      titleAz: item.titleAz,
      titleRu: item.titleRu,
      titleEn: item.titleEn,
      captionAz: item.captionAz,
      captionRu: item.captionRu,
      captionEn: item.captionEn,
      videoUrl: item.videoUrl ?? '',
      durationLabel: item.durationLabel ?? '',
      displayOrder: String(item.displayOrder),
      isPublished: item.isPublished,
      existingImageUrl: item.imageUrl,
      imageUpload: null,
    });
    setLang('az');
    setError(null);
    setFormOpen(true);
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setError(null);
    if (file.size > 3 * 1024 * 1024) {
      setError('Şəkil ölçüsü 3 MB həddini aşmamalıdır.');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({
        ...prev,
        imageUpload: {
          dataBase64: dataUrl,
          mimeType: file.type,
          fileName: file.name,
          previewUrl: dataUrl,
        },
      }));
    } catch {
      setError('Şəkil oxuna bilmədi.');
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!form.titleAz.trim()) {
      setError('Azərbaycan dilində başlıq daxil edilməlidir.');
      return;
    }

    if (!form.id && !form.imageUpload) {
      setError('Şəkil yüklənməlidir.');
      return;
    }

    if (form.mediaType === 'video_reel' && !form.videoUrl.trim()) {
      setError('Video keçidi daxil edilməlidir.');
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const payload: Record<string, unknown> = {
        mediaType: form.mediaType,
        category: form.category,
        titleAz: form.titleAz.trim(),
        titleRu: form.titleRu.trim() || undefined,
        titleEn: form.titleEn.trim() || undefined,
        captionAz: form.captionAz.trim(),
        captionRu: form.captionRu.trim() || undefined,
        captionEn: form.captionEn.trim() || undefined,
        displayOrder: Number(form.displayOrder) || 0,
        isPublished: form.isPublished,
        videoUrl: form.mediaType === 'video_reel' ? form.videoUrl.trim() : null,
        durationLabel:
          form.mediaType === 'video_reel' && form.durationLabel.trim()
            ? form.durationLabel.trim()
            : null,
      };

      if (form.imageUpload) {
        payload.imageUpload = {
          dataBase64: form.imageUpload.dataBase64,
          mimeType: form.imageUpload.mimeType,
        };
      }

      const res = await fetch(isEdit ? `/api/clinician/media/${form.id}` : '/api/clinician/media', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianMediaItemDTO;
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Media qeydi yadda saxlanıla bilmədi.');
        return;
      }

      const saved = json.data;
      onMediaChanged(
        isEdit
          ? mediaItems.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...mediaItems]
      );
      setFormOpen(false);
    } catch {
      setError('Şəbəkə xətası baş verdi. Yenidən cəhd edin.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (item: ClinicianMediaItemDTO) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/media/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !item.isPublished }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicianMediaItemDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Status yenilənə bilmədi.');
        return;
      }
      onMediaChanged(mediaItems.map((row) => (row.id === item.id ? json.data! : row)));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ClinicianMediaItemDTO) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/media/${item.id}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? 'Media qeydi silinə bilmədi.');
        return;
      }
      onMediaChanged(mediaItems.filter((row) => row.id !== item.id));
    } finally {
      setBusyId(null);
    }
  };

  const previewSrc = form.imageUpload?.previewUrl ?? form.existingImageUrl;

  return (
    <div className="space-y-6" data-testid="media-manager-tab">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl font-medium text-ink">
            Klinika qalereyası və video bələdçilər
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Ana səhifədə görünən həkim, klinika fotoşəkilləri və qısa maarifləndirici videoları
            idarə edin.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            data-testid="add-clinic-photo-button"
            onClick={() => openCreate('photo')}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Şəkil əlavə et</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-testid="add-video-reel-button"
            onClick={() => openCreate('video_reel')}
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            <span>Video əlavə et</span>
          </Button>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: 'Hamısı', count: mediaItems.length },
            {
              id: 'photo',
              label: 'Klinika qalereyası',
              count: mediaItems.filter((m) => m.mediaType === 'photo').length,
            },
            {
              id: 'video_reel',
              label: 'Video bələdçilər',
              count: mediaItems.filter((m) => m.mediaType === 'video_reel').length,
            },
          ] as const
        ).map((tab) => {
          const active = filterType === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={
                active
                  ? 'inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-primary-subtle px-3 text-xs font-semibold text-primary'
                  : 'inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary hover:text-ink'
              }
            >
              <span>{tab.label}</span>
              <span className="font-mono tabular-nums">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger-fg/20 bg-danger-bg px-4 py-3 text-sm text-danger-fg"
        >
          {error}
        </div>
      )}

      {/* Create / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          data-testid="media-manager-form"
          className="space-y-5 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
            <h3 className="text-base font-semibold text-ink">
              {form.id
                ? 'Media qeydinə düzəliş'
                : form.mediaType === 'video_reel'
                  ? 'Yeni video bələdçi'
                  : 'Yeni klinika şəkli'}
            </h3>

            <div className="inline-flex rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-0.5">
              {(['az', 'ru', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={
                    lang === code
                      ? 'cursor-pointer rounded-[var(--radius-sm)] bg-canvas px-2.5 py-1 text-xs font-semibold uppercase text-primary shadow-xs'
                      : 'cursor-pointer px-2.5 py-1 text-xs font-medium uppercase text-ink-secondary hover:text-ink'
                  }
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="media-type-select">Media növü</Label>
              <NativeSelect
                id="media-type-select"
                value={form.mediaType}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    mediaType: e.target.value as ClinicMediaType,
                  }))
                }
              >
                <option value="photo">Klinika fotoşəkli</option>
                <option value="video_reel">Video bələdçi</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="media-category-select">Kateqoriya</Label>
              <NativeSelect
                id="media-category-select"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    category: e.target.value as ClinicMediaCategory,
                  }))
                }
              >
                <option value="doctor">Həkim</option>
                <option value="hospital">Klinika</option>
                <option value="procedure">Prosedurlar</option>
                <option value="education">Maarifləndirmə</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="media-order-input">Sıra nömrəsi</Label>
              <Input
                id="media-order-input"
                type="number"
                min={0}
                max={999}
                value={form.displayOrder}
                onChange={(e) => setForm((prev) => ({ ...prev, displayOrder: e.target.value }))}
              />
            </div>
          </div>

          {/* Localized Title & Caption */}
          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="media-title-input">
                {lang === 'az'
                  ? 'Başlıq · Azərbaycan dili'
                  : lang === 'ru'
                    ? 'Başlıq · Rus dili'
                    : 'Başlıq · İngilis dili'}
              </Label>
              <Input
                id="media-title-input"
                value={lang === 'az' ? form.titleAz : lang === 'ru' ? form.titleRu : form.titleEn}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) =>
                    lang === 'az'
                      ? { ...prev, titleAz: val }
                      : lang === 'ru'
                        ? { ...prev, titleRu: val }
                        : { ...prev, titleEn: val }
                  );
                }}
                placeholder="Məsələn: Dermatoskopik müayinə otağı"
                required={lang === 'az'}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="media-caption-input">
                {lang === 'az'
                  ? 'Qısa təsvir · Azərbaycan dili'
                  : lang === 'ru'
                    ? 'Qısa təsvir · Rus dili'
                    : 'Qısa təsvir · İngilis dili'}
              </Label>
              <Textarea
                id="media-caption-input"
                rows={2}
                value={
                  lang === 'az' ? form.captionAz : lang === 'ru' ? form.captionRu : form.captionEn
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) =>
                    lang === 'az'
                      ? { ...prev, captionAz: val }
                      : lang === 'ru'
                        ? { ...prev, captionRu: val }
                        : { ...prev, captionEn: val }
                  );
                }}
                placeholder="Klinika və ya prosedur haqqında qısa izah"
              />
            </div>
          </div>

          {/* Video fields */}
          {form.mediaType === 'video_reel' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="media-video-url">Video keçidi</Label>
                <Input
                  id="media-video-url"
                  type="text"
                  value={form.videoUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, videoUrl: e.target.value }))}
                  placeholder="https://www.instagram.com/reel/... və ya https://www.youtube.com/watch?v=..."
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="media-duration-input">Müddət</Label>
                <Input
                  id="media-duration-input"
                  type="text"
                  value={form.durationLabel}
                  onChange={(e) => setForm((prev) => ({ ...prev, durationLabel: e.target.value }))}
                  placeholder="0:45"
                />
              </div>
            </div>
          )}

          {/* Photo / Video Cover Upload */}
          <div className="space-y-2">
            <Label htmlFor="media-file-input">
              {form.mediaType === 'video_reel' ? 'Video üz qabığı şəkli' : 'Klinika fotoşəkli'}
            </Label>
            <div className="flex flex-wrap items-center gap-4">
              <label
                htmlFor="media-file-input"
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-4 text-sm font-medium text-primary transition-colors hover:bg-primary-subtle"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{form.imageUpload ? form.imageUpload.fileName : 'Şəkil seçin'}</span>
              </label>
              <input
                id="media-file-input"
                data-testid="media-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
              />
              {previewSrc && (
                <div className="relative h-16 w-16 overflow-hidden rounded-[var(--radius-md)] border border-hairline bg-surface-subtle">
                  <Image
                    src={previewSrc}
                    alt="Önizləmə"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              Yalnız JPEG, PNG və ya WebP formatı, maksimum 3 MB.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink">
              <Checkbox
                checked={form.isPublished}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, isPublished: Boolean(checked) }))
                }
              />
              <span>Ana səhifədə dərhal göstər</span>
            </label>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setFormOpen(false)}
              >
                Ləğv et
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={saving}
                data-testid="media-save-button"
              >
                {saving ? 'Yadda saxlanır...' : 'Yadda saxla'}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Media Items Grid */}
      {visibleItems.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-dashed border-border-strong bg-canvas p-10 text-center">
          <p className="text-sm text-ink-secondary">Hələ əlavə edilmiş media qeydi yoxdur.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => (
            <article
              key={item.id}
              data-testid={`clinician-media-card-${item.id}`}
              className="flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-hairline bg-surface-subtle">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.titleAz}
                    fill
                    unoptimized={item.imageUrl.startsWith('/api/')}
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className={
                      item.category === 'doctor' ? 'object-cover object-top' : 'object-cover'
                    }
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-muted">
                    <ImageIcon className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}

                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <Badge variant={item.mediaType === 'video_reel' ? 'primary' : 'neutral'}>
                    {item.mediaType === 'video_reel' ? 'Video bələdçi' : 'Fotoşəkil'}
                  </Badge>
                  <Badge variant="neutral">{CATEGORY_LABELS[item.category]}</Badge>
                </div>

                {item.durationLabel && (
                  <span className="absolute right-2.5 bottom-2.5 rounded-full bg-ink/80 px-2 py-0.5 font-mono text-xs text-canvas tabular-nums">
                    {item.durationLabel}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">{item.titleAz}</h3>
                  <Badge variant={item.isPublished ? 'success' : 'neutral'}>
                    {item.isPublished ? 'Dərc edilib' : 'Gizlidir'}
                  </Badge>
                </div>

                {item.captionAz && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                    {item.captionAz}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busyId === item.id}
                    onClick={() => void handleTogglePublished(item)}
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
                    disabled={busyId === item.id}
                    onClick={() => openEdit(item)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Düzəliş</span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busyId === item.id}
                    data-testid={`delete-media-${item.id}`}
                    onClick={() => void handleDelete(item)}
                    className="ml-auto text-danger-fg hover:border-danger-fg/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sil</span>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
