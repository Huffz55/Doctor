'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Check, Copy, QrCode, Save, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox, Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import type { ClinicSettingsDTO } from '@/modules/site-config';
import { ClinicQrKit } from './clinic-qr-kit';

interface ClinicSettingsTabProps {
  initialSettings: ClinicSettingsDTO;
  onSettingsSaved: (next: ClinicSettingsDTO) => void;
}

type LangKey = 'az' | 'ru' | 'en';
type SettingsSection = 'general' | 'qr';

const LANG_TABS: Array<{ key: LangKey; label: string }> = [
  { key: 'az', label: 'Azərbaycan' },
  { key: 'ru', label: 'Русский' },
  { key: 'en', label: 'English' },
];

export function ClinicSettingsTab({ initialSettings, onSettingsSaved }: ClinicSettingsTabProps) {
  const [section, setSection] = useState<SettingsSection>('general');
  const [form, setForm] = useState<ClinicSettingsDTO>(initialSettings);
  const [lang, setLang] = useState<LangKey>('az');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [calendarFeedUrl, setCalendarFeedUrl] = useState<string | null>(null);
  const [googleAutoSyncActive, setGoogleAutoSyncActive] = useState(false);
  const [copiedCalendarFeed, setCopiedCalendarFeed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/clinician/calendar-feed/url')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            ok?: boolean;
            data?: { feedPath?: string; googleCalendarConfigured?: boolean };
          } | null
        ) => {
          if (!active || !json?.ok || !json.data?.feedPath) return;
          const origin = typeof window !== 'undefined' ? window.location.origin : '';
          setCalendarFeedUrl(`${origin}${json.data.feedPath}`);
          setGoogleAutoSyncActive(Boolean(json.data.googleCalendarConfigured));
        }
      )
      .catch(() => {
        // Optional feed fetch
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyCalendarFeed = async () => {
    if (!calendarFeedUrl) return;
    try {
      await navigator.clipboard.writeText(calendarFeedUrl);
      setCopiedCalendarFeed(true);
      setTimeout(() => setCopiedCalendarFeed(false), 2500);
    } catch {
      // Optional clipboard
    }
  };

  const updateLocalized = (
    field:
      | 'clinicName'
      | 'addressLine'
      | 'district'
      | 'city'
      | 'saturdayCities'
      | 'sundayCities'
      | 'doctorTitle'
      | 'mission'
      | 'announcementText',
    value: string
  ) => {
    setSavedNotice(false);
    setForm((prev) => ({
      ...prev,
      [field]: {
        ...prev[field],
        [lang]: value,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const res = await fetch('/api/clinician/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: ClinicSettingsDTO;
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Klinika ayarları yadda saxlanıla bilmədi.');
        return;
      }

      setForm(json.data);
      onSettingsSaved(json.data);
      setSavedNotice(true);
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-section Switcher */}
      <div
        role="tablist"
        aria-label="Klinika ayarları bölmələri"
        className="print:hidden inline-flex max-w-full flex-wrap gap-1 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={section === 'general'}
          data-testid="settings-subtab-general"
          onClick={() => setSection('general')}
          className={
            section === 'general'
              ? 'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-primary-subtle px-3.5 text-sm font-semibold text-primary'
              : 'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] px-3.5 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
          }
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Sayt ayarları</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={section === 'qr'}
          data-testid="settings-subtab-qr"
          onClick={() => setSection('qr')}
          className={
            section === 'qr'
              ? 'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-primary-subtle px-3.5 text-sm font-semibold text-primary'
              : 'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] px-3.5 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
          }
        >
          <QrCode className="h-4 w-4" aria-hidden="true" />
          <span>Klinika QR kartları</span>
        </button>
      </div>

      {section === 'qr' ? (
        <ClinicQrKit clinicName={form.clinicName.az} phoneDisplay={form.phoneDisplay} />
      ) : (
        <form onSubmit={handleSave} className="space-y-6" data-testid="clinic-settings-form">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-medium text-ink">Klinika ayarları</h2>
              <p className="text-sm text-ink-secondary">
                Dəyişikliklər yadda saxlanıldığı anda saytın bütün bölmələrində yenilənir.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="tablist"
                aria-label="Mətn dili"
                className="inline-flex rounded-[var(--radius-md)] border border-hairline bg-canvas p-0.5"
              >
                {LANG_TABS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={lang === item.key}
                    onClick={() => setLang(item.key)}
                    className={
                      lang === item.key
                        ? 'cursor-pointer rounded-[var(--radius-sm)] bg-primary-subtle px-3 py-1.5 text-xs font-semibold text-primary'
                        : 'cursor-pointer px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink'
                    }
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <Button type="submit" disabled={saving} data-testid="save-clinic-settings-btn">
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Yadda saxlanılır...' : 'Ayarları saxla'}</span>
              </Button>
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

          {savedNotice && (
            <div
              role="status"
              data-testid="clinic-settings-saved"
              className="flex items-center gap-2 rounded-[var(--radius-md)] border border-success-fg/25 bg-success-bg px-4 py-3 text-sm font-medium text-success-fg"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Klinika ayarları yeniləndi və saytda yayımlandı.</span>
            </div>
          )}

          {/* Card 1: İş saatları və ünvan */}
          <section className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
            <div className="border-b border-hairline pb-3">
              <h3 className="font-serif text-lg font-medium text-ink">İş saatları və ünvan</h3>
              <p className="text-xs text-ink-muted">
                Bakı əsas klinika ünvanı, həftəiçi qəbul saatları və həftəsonu regional
                istiqamətlər.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-clinic-name">Klinika adı</Label>
                <Input
                  id="settings-clinic-name"
                  value={form.clinicName[lang] ?? ''}
                  onChange={(e) => updateLocalized('clinicName', e.target.value)}
                  required={lang === 'az'}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-weekday-hours">Bakı həftəiçi qəbul saatları</Label>
                <Input
                  id="settings-weekday-hours"
                  value={form.weekdayHours}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, weekdayHours: e.target.value }));
                  }}
                  className="font-mono text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-address">Küçə və bina ünvanı</Label>
                <Input
                  id="settings-address"
                  value={form.addressLine[lang] ?? ''}
                  onChange={(e) => updateLocalized('addressLine', e.target.value)}
                  required={lang === 'az'}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-district">Rayon</Label>
                  <Input
                    id="settings-district"
                    value={form.district[lang] ?? ''}
                    onChange={(e) => updateLocalized('district', e.target.value)}
                    required={lang === 'az'}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settings-city">Şəhər</Label>
                  <Input
                    id="settings-city"
                    value={form.city[lang] ?? ''}
                    onChange={(e) => updateLocalized('city', e.target.value)}
                    required={lang === 'az'}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settings-postal">Poçt indeksi</Label>
                  <Input
                    id="settings-postal"
                    value={form.postalCode}
                    onChange={(e) => {
                      setSavedNotice(false);
                      setForm((prev) => ({ ...prev, postalCode: e.target.value }));
                    }}
                    className="font-mono text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-saturday-cities">Şənbə regional şəhərləri</Label>
                <Input
                  id="settings-saturday-cities"
                  value={form.saturdayCities[lang] ?? ''}
                  onChange={(e) => updateLocalized('saturdayCities', e.target.value)}
                  required={lang === 'az'}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-sunday-cities">Bazar regional şəhərləri</Label>
                <Input
                  id="settings-sunday-cities"
                  value={form.sundayCities[lang] ?? ''}
                  onChange={(e) => updateLocalized('sundayCities', e.target.value)}
                  required={lang === 'az'}
                />
              </div>
            </div>
          </section>

          {/* Card 2: Əlaqə və sosial şəbəkələr */}
          <section className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
            <div className="border-b border-hairline pb-3">
              <h3 className="font-serif text-lg font-medium text-ink">Əlaqə və sosial şəbəkələr</h3>
              <p className="text-xs text-ink-muted">
                Telefon, WhatsApp, e-poçt, xəritə marşrutu və rəsmi sosial hesab keçidləri.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-phone">Əsas telefon nömrəsi</Label>
                <Input
                  id="settings-phone"
                  value={form.phoneDisplay}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, phoneDisplay: e.target.value }));
                  }}
                  className="font-mono text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-whatsapp">WhatsApp nömrəsi</Label>
                <Input
                  id="settings-whatsapp"
                  value={form.whatsappDigits}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, whatsappDigits: e.target.value }));
                  }}
                  className="font-mono text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-email">E-poçt ünvanı</Label>
                <Input
                  id="settings-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, email: e.target.value }));
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-map-url">Google Xəritə marşrut keçidi</Label>
                <Input
                  id="settings-map-url"
                  type="url"
                  value={form.mapDirectionsUrl}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, mapDirectionsUrl: e.target.value }));
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-social-wa">WhatsApp keçidi</Label>
                <Input
                  id="settings-social-wa"
                  type="url"
                  value={form.socialWhatsapp}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, socialWhatsapp: e.target.value }));
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-social-ig">Instagram keçidi</Label>
                <Input
                  id="settings-social-ig"
                  type="url"
                  value={form.socialInstagram}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, socialInstagram: e.target.value }));
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-social-fb">Facebook keçidi</Label>
                <Input
                  id="settings-social-fb"
                  type="url"
                  value={form.socialFacebook}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, socialFacebook: e.target.value }));
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-social-tt">TikTok keçidi</Label>
                <Input
                  id="settings-social-tt"
                  type="url"
                  value={form.socialTiktok}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, socialTiktok: e.target.value }));
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="settings-social-yt">YouTube keçidi</Label>
                <Input
                  id="settings-social-yt"
                  type="url"
                  value={form.socialYoutube}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, socialYoutube: e.target.value }));
                  }}
                  required
                />
              </div>
            </div>
          </section>

          {/* Card 3: Həkim profili və missiya */}
          <section className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
            <div className="border-b border-hairline pb-3">
              <h3 className="font-serif text-lg font-medium text-ink">Həkim profili və missiya</h3>
              <p className="text-xs text-ink-muted">
                Əsas səhifədə, Haqqımda bölməsində və alt paneldə göstərilən peşəkar məlumatlar.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="settings-doctor-title">İxtisas başlığı</Label>
                <Input
                  id="settings-doctor-title"
                  value={form.doctorTitle[lang] ?? ''}
                  onChange={(e) => updateLocalized('doctorTitle', e.target.value)}
                  required={lang === 'az'}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-experience-years">Klinik təcrübə ili</Label>
                <Input
                  id="settings-experience-years"
                  type="number"
                  min={1}
                  max={80}
                  value={form.experienceYears}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({
                      ...prev,
                      experienceYears: Number(e.target.value) || 1,
                    }));
                  }}
                  className="font-mono text-sm tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-mission">Missiya bəyanatı</Label>
              <Textarea
                id="settings-mission"
                rows={3}
                value={form.mission[lang] ?? ''}
                onChange={(e) => updateLocalized('mission', e.target.value)}
                required={lang === 'az'}
              />
            </div>
          </section>

          {/* Card 4: Elan və məzuniyyət bildirişi */}
          <section className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
              <div>
                <h3 className="font-serif text-lg font-medium text-ink">
                  Elan və məzuniyyət bildirişi
                </h3>
                <p className="text-xs text-ink-muted">
                  Aktiv edildikdə saytın yuxarı hissəsində pasiyentlər üçün tək sətirlik bildiriş
                  göstərilir.
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                <Checkbox
                  id="settings-announcement-enabled"
                  checked={form.announcementEnabled}
                  onCheckedChange={(checked) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, announcementEnabled: checked === true }));
                  }}
                />
                <span>Elan zolağını göstər</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="settings-announcement-text">Elan mətni</Label>
                <Input
                  id="settings-announcement-text"
                  value={form.announcementText[lang] ?? ''}
                  onChange={(e) => updateLocalized('announcementText', e.target.value)}
                  placeholder="Məsələn: 20–24 mart tarixlərində klinika bayram cədvəli ilə işləyir"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-announcement-tone">Bildiriş üslubu</Label>
                <NativeSelect
                  id="settings-announcement-tone"
                  value={form.announcementTone}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setForm((prev) => ({
                      ...prev,
                      announcementTone: e.target.value === 'warning' ? 'warning' : 'info',
                    }));
                  }}
                >
                  <option value="info">Məlumatlandırıcı</option>
                  <option value="warning">Vacib xəbərdarlıq</option>
                </NativeSelect>
              </div>
            </div>
          </section>

          {/* Card 5: Bölmə görünürlüyü */}
          <section className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5">
            <div className="border-b border-hairline pb-3">
              <h3 className="font-serif text-lg font-medium text-ink">Bölmə görünürlüyü</h3>
              <p className="text-xs text-ink-muted">
                Saytda hansı klinik bölmələrin və imkanların pasiyentlərə açıq olacağını seçin.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/50 p-3.5">
                <Checkbox
                  id="settings-show-before-after"
                  checked={form.showBeforeAfter}
                  onCheckedChange={(checked) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, showBeforeAfter: checked === true }));
                  }}
                />
                <div className="space-y-0.5">
                  <span className="block text-sm font-medium text-ink">
                    Müalicə nəticələri bölməsi
                  </span>
                  <span className="block text-xs text-ink-secondary">
                    İxtisaslar menyusunda və əsas səhifədə pasiyent razılıqlı nəticələri göstər.
                  </span>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/50 p-3.5">
                <Checkbox
                  id="settings-enable-photo-intake"
                  checked={form.enablePhotoIntake}
                  onCheckedChange={(checked) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, enablePhotoIntake: checked === true }));
                  }}
                />
                <div className="space-y-0.5">
                  <span className="block text-sm font-medium text-ink">
                    Ön müayinə foto göndərişi
                  </span>
                  <span className="block text-xs text-ink-secondary">
                    Pasiyentlərin qəbula yazıldıqdan sonra şifrəli dəri fotosu əlavə etməsinə icazə
                    ver.
                  </span>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/50 p-3.5">
                <Checkbox
                  id="settings-enable-online"
                  checked={form.enableOnlineConsultation}
                  onCheckedChange={(checked) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, enableOnlineConsultation: checked === true }));
                  }}
                />
                <div className="space-y-0.5">
                  <span className="block text-sm font-medium text-ink">
                    Onlayn video konsultasiya
                  </span>
                  <span className="block text-xs text-ink-secondary">
                    Qəbul formasında onlayn video görüş seçimini aktivləşdir.
                  </span>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/50 p-3.5">
                <Checkbox
                  id="settings-enable-self-check"
                  checked={form.enableSelfCheckTools}
                  onCheckedChange={(checked) => {
                    setSavedNotice(false);
                    setForm((prev) => ({ ...prev, enableSelfCheckTools: checked === true }));
                  }}
                />
                <div className="space-y-0.5">
                  <span className="block text-sm font-medium text-ink">
                    İnteraktiv hazırlıq alətləri
                  </span>
                  <span className="block text-xs text-ink-secondary">
                    Pasiyentlər üçün ilkin yoxlama və istiqamətləndirmə vasitələrini aktiv saxla.
                  </span>
                </div>
              </label>
            </div>
          </section>

          {/* Card 6: Google Təqvim Sinxronizasiyası (.ics Abunə Linki) */}
          {calendarFeedUrl && (
            <section
              data-testid="settings-google-calendar-card"
              className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h3 className="font-serif text-lg font-medium text-ink">
                    Google Təqvim sinxronizasiyası
                  </h3>
                </div>
                <span className="rounded-full border border-hairline bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                  {googleAutoSyncActive ? 'Google API aktivdir' : 'Canlı .ics abunəsi aktivdir'}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-ink-secondary">
                Aşağıdakı linki Google Təqvimdə &ldquo;URL ilə əlavə et&rdquo; bölməsinə yapışdırın
                ki, bütün aktiv qəbullar avtomatik olaraq təqviminizdə görünsün.
              </p>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  readOnly
                  value={calendarFeedUrl}
                  data-testid="settings-ics-feed-url"
                  aria-label="Google Təqvim .ics abunə linki"
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleCopyCalendarFeed()}
                  data-testid="settings-ics-copy-btn"
                  className="shrink-0"
                >
                  {copiedCalendarFeed ? (
                    <>
                      <Check className="h-4 w-4 text-success-fg" aria-hidden="true" />
                      <span>Kopyalandı</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Linki kopyala</span>
                    </>
                  )}
                </Button>
              </div>
            </section>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Yadda saxlanılır...' : 'Ayarları saxla'}</span>
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
