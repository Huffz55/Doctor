'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input } from '@/components/ui/input';

export function ClinicianLoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password) {
      setError('Zəhmət olmasa şifrəni daxil edin.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/clinician/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as { ok: boolean; code?: string; message?: string };
      if (!res.ok || !data.ok) {
        setError(data.message ?? 'Giriş zamanı xəta baş verdi.');
        return;
      }

      router.push('/clinician');
      router.refresh();
    } catch {
      setError('Şəbəkə xətası baş verdi. Zəhmət olmasa yenidən cəhd edin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-8">
      <div className="space-y-2.5">
        <span className="block h-px w-10 bg-accent-warm/80" aria-hidden="true" />
        <h2 className="font-serif text-[clamp(1.75rem,2.4vw,2.15rem)] font-medium leading-tight tracking-[-0.02em] text-cinema">
          Xoş gəlmisiniz
        </h2>
        <p className="text-sm text-ink-muted">Həkim portalına giriş üçün şifrənizi daxil edin.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="clinician-password">Həkim giriş şifrəsi</Label>
          <div className="relative">
            <Input
              id="clinician-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Şifrəni daxil edin"
              aria-invalid={Boolean(error)}
              required
              className="h-12 border-hairline bg-surface-elevated pr-12 text-base hover:border-border-strong focus-visible:border-primary"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Şifrəni gizlət' : 'Şifrəni göstər'}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 inline-flex min-w-[44px] cursor-pointer items-center justify-center rounded-r-[var(--radius-md)] text-ink-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-fg"
          >
            {error}
          </div>
        )}

        <Button type="submit" size="lg" disabled={submitting} className="w-full">
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? 'Yoxlanılır...' : 'Daxil ol'}</span>
        </Button>
      </form>
    </div>
  );
}
