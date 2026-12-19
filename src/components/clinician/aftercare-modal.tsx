'use client';

import { useEffect, useState } from 'react';
import { Check, ClipboardList, Copy, MessageCircle, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { AFTERCARE_TEMPLATES, getAftercareTemplateByKey } from '@/lib/clinical/aftercare-templates';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { ClinicianAftercareSheetDTO, CreatedAftercareSheetDTO } from '@/modules/aftercare';

interface AftercareModalProps {
  appointmentId: string;
  referenceCode: string;
  patientName: string;
  onClose: () => void;
}

export function AftercareModal({
  appointmentId,
  referenceCode,
  patientName,
  onClose,
}: AftercareModalProps) {
  const defaultTemplate = AFTERCARE_TEMPLATES[0]!;
  const [templateKey, setTemplateKey] = useState(defaultTemplate.key);
  const [title, setTitle] = useState(defaultTemplate.title);
  const [instructions, setInstructions] = useState(defaultTemplate.instructions);
  const [warningSigns, setWarningSigns] = useState(defaultTemplate.warningSigns);
  const [nextStepNote, setNextStepNote] = useState(defaultTemplate.nextStepNote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedAftercareSheetDTO | null>(null);
  const [copied, setCopied] = useState(false);
  const [previousSheets, setPreviousSheets] = useState<ClinicianAftercareSheetDTO[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/clinician/appointments/${appointmentId}/aftercare`)
      .then(async (res) => {
        const json = (await res.json()) as {
          ok: boolean;
          data?: ClinicianAftercareSheetDTO[];
        };
        if (!cancelled && res.ok && json.ok && Array.isArray(json.data)) {
          setPreviousSheets(json.data);
        }
      })
      .catch(() => {
        // Non-blocking history load
      });

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKey);
    };
  }, [appointmentId, onClose]);

  const handleTemplateChange = (nextKey: string) => {
    setTemplateKey(nextKey);
    const tpl = getAftercareTemplateByKey(nextKey);
    if (tpl) {
      setTitle(tpl.title);
      setInstructions(tpl.instructions);
      setWarningSigns(tpl.warningSigns);
      setNextStepNote(tpl.nextStepNote);
    }
    setCreated(null);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/clinician/appointments/${appointmentId}/aftercare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateKey,
          title: title.trim(),
          instructions: instructions.trim(),
          warningSigns: warningSigns.trim(),
          nextStepNote: nextStepNote.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        data?: CreatedAftercareSheetDTO;
      };
      if (!res.ok || !json.ok || !json.data) {
        setError(json.message ?? 'Baxım təlimatı saxlanıla bilmədi.');
        return;
      }
      setCreated(json.data);
      setPreviousSheets((prev) => [json.data!, ...prev]);
    } catch {
      setError('Şəbəkə xətası baş verdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aftercare-modal-title"
      data-testid="aftercare-modal"
      data-nested-modal="true"
      className="studio-nested-modal fixed inset-0 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
          <div className="space-y-1">
            <h3
              id="aftercare-modal-title"
              className="flex items-center gap-2 font-serif text-xl font-medium text-ink"
            >
              <ClipboardList className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Baxım təlimatı</span>
            </h3>
            <p className="text-xs text-ink-secondary">
              {patientName} · <span className="font-mono">{referenceCode}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Bağla"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-hairline text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="aftercare-template">Hazır nümunə</Label>
              <NativeSelect
                id="aftercare-template"
                data-testid="aftercare-template-select"
                value={templateKey}
                onChange={(e) => handleTemplateChange(e.target.value)}
              >
                {AFTERCARE_TEMPLATES.map((tpl) => (
                  <option key={tpl.key} value={tpl.key}>
                    {tpl.title}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="aftercare-title">Təlimat başlığı</Label>
              <Input
                id="aftercare-title"
                data-testid="aftercare-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="aftercare-instructions">Qulluq addımları</Label>
            <Textarea
              id="aftercare-instructions"
              data-testid="aftercare-instructions-input"
              rows={5}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="aftercare-warnings">Diqqət edilməli əlamətlər</Label>
              <Textarea
                id="aftercare-warnings"
                rows={3}
                value={warningSigns}
                onChange={(e) => setWarningSigns(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="aftercare-next-step">Növbəti addım qeydi</Label>
              <Textarea
                id="aftercare-next-step"
                data-testid="aftercare-next-step-input"
                rows={3}
                value={nextStepNote}
                onChange={(e) => setNextStepNote(e.target.value)}
              />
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

          {created && (
            <div
              data-testid="aftercare-created-actions"
              data-public-path={created.publicPath}
              data-print-path={created.printPath}
              className="space-y-3 rounded-[var(--radius-md)] border border-primary-border bg-primary-subtle/60 p-4"
            >
              <p className="text-xs font-semibold text-primary">
                Baxım təlimatı hazırlandı. Çap edə və ya pasiyentə göndərə bilərsiniz.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={created.printPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="aftercare-open-print"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] bg-primary px-3.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Çap et və ya yadda saxla</span>
                </a>

                <a
                  href={created.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="aftercare-whatsapp-link"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] border border-primary bg-canvas px-3.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-subtle"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp ilə göndər</span>
                </a>

                <Button type="button" variant="secondary" size="sm" onClick={handleCopyLink}>
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success-fg" aria-hidden="true" />
                      <span>Kopyalandı</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Keçidi kopyala</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-hairline pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Bağla
            </Button>
            <Button type="submit" disabled={saving} data-testid="aftercare-save-btn">
              {saving ? 'Hazırlanır...' : 'Təlimatı hazırla'}
            </Button>
          </div>
        </form>

        {previousSheets.length > 0 && (
          <div className="mt-5 space-y-2 border-t border-hairline pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Əvvəl hazırlanmış təlimatlar
            </p>
            <div className="divide-y divide-hairline rounded-[var(--radius-md)] border border-hairline">
              {previousSheets.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-medium text-ink">{item.title}</span>
                    <span className="ml-2 font-mono text-ink-muted tabular-nums">
                      {formatHumanDate(item.createdAt, 'az', { includeYear: true })}
                    </span>
                  </div>
                  <a
                    href={item.printPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Çap et və ya yadda saxla</span>
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
