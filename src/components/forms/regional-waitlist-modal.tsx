'use client';

import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input } from '@/components/ui/input';
import type { Locale } from '@/lib/db/types';
import { TurnstileField } from './turnstile-field';

interface RegionalWaitlistModalProps {
  open: boolean;
  onClose: () => void;
  citySlug: string;
  cityName: string;
  locale: Locale;
  turnstileSiteKey: string;
  devBypassTurnstile?: boolean;
  nonce?: string;
  specialtySlug?: string | null;
}

export function RegionalWaitlistModal({
  open,
  onClose,
  citySlug,
  cityName,
  locale,
  turnstileSiteKey,
  devBypassTurnstile = false,
  nonce,
  specialtySlug = null,
}: RegionalWaitlistModalProps) {
  const t = useTranslations('waitlist');
  const tErrors = useTranslations('errors');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [turnstileToken, setTurnstileToken] = useState(
    devBypassTurnstile ? 'dev-bypass-token' : ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleClose = () => {
    setError(null);
    setSubmitted(false);
    setFullName('');
    setPhone('');
    setTurnstileToken(devBypassTurnstile ? 'dev-bypass-token' : '');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError(tErrors('nameRequired'));
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setError(tErrors('phoneRequired'));
      return;
    }
    if (!devBypassTurnstile && !turnstileToken) {
      setError(tErrors('turnstileRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: citySlug,
          fullName: fullName.trim(),
          phone: phone.trim(),
          specialtySlug,
          turnstileToken,
        }),
      });
      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        if (res.status === 429) {
          setError(tErrors('rateLimited'));
        } else if (data.code === 'TURNSTILE_FAILED') {
          setError(tErrors('turnstileRequired'));
        } else {
          setError(tErrors('validationFailed'));
        }
        return;
      }
      setSubmitted(true);
    } catch {
      setError(tErrors('generic'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-anchor/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="waitlist-modal-title"
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5 shadow-lg sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="waitlist-modal-title" className="font-serif text-xl font-medium text-ink">
              {t('modalTitle')}
            </h2>
            <p className="text-sm text-ink-secondary">{t('modalSubtitle', { city: cityName })}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t('close')}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-hairline text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface-subtle p-4">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-success-fg"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">{t('successTitle')}</p>
                <p className="text-sm text-ink-secondary">{t('successBody', { city: cityName })}</p>
              </div>
            </div>
            <Button type="button" onClick={handleClose} className="w-full">
              {t('close')}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="waitlist-fullname">{t('fullNameLabel')}</Label>
              <Input
                id="waitlist-fullname"
                name="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('fullNamePlaceholder')}
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="waitlist-phone">{t('phoneLabel')}</Label>
              <Input
                id="waitlist-phone"
                name="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('phonePlaceholder')}
                className="font-mono tabular-nums"
                required
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3 py-2.5 text-xs font-medium text-danger-fg"
              >
                {error}
              </div>
            )}

            <TurnstileField
              siteKey={turnstileSiteKey}
              locale={locale}
              nonce={nonce}
              devBypass={devBypassTurnstile}
              onToken={setTurnstileToken}
            />

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={handleClose}>
                {t('close')}
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? t('submitting') : t('submit')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface RegionalWaitlistTriggerProps {
  citySlug: string;
  cityName: string;
  locale: Locale;
  turnstileSiteKey: string;
  devBypassTurnstile?: boolean;
  nonce?: string;
  specialtySlug?: string | null;
  className?: string;
}

export function RegionalWaitlistTrigger({
  citySlug,
  cityName,
  locale,
  turnstileSiteKey,
  devBypassTurnstile = false,
  nonce,
  specialtySlug = null,
  className,
}: RegionalWaitlistTriggerProps) {
  const t = useTranslations('waitlist');
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        data-testid={`waitlist-trigger-${citySlug}`}
        onClick={() => setOpen(true)}
        className={
          className ??
          'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-secondary underline-offset-4 transition-colors hover:text-primary hover:underline'
        }
      >
        <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('trigger')}</span>
      </button>

      <RegionalWaitlistModal
        open={open}
        onClose={() => setOpen(false)}
        citySlug={citySlug}
        cityName={cityName}
        locale={locale}
        turnstileSiteKey={turnstileSiteKey}
        devBypassTurnstile={devBypassTurnstile}
        nonce={nonce}
        specialtySlug={specialtySlug}
      />
    </>
  );
}
