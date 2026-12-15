'use client';

import { useState } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/form-primitives';
import { Input } from '@/components/ui/input';

export function ClinicianLoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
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
    <div className="w-full max-w-md space-y-6">
      <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-8">
        <div className="space-y-2 border-b border-hairline pb-6">
          <p className="type-eyebrow text-primary">MƏLHƏM BEYNƏLXALQ HOSPİTAL</p>
          <h1 className="font-serif text-2xl font-medium tracking-tight text-ink text-balance">
            Dr. Pərviz Dadaşov — Həkim Paneli
          </h1>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Qəbul sorğuları, şifrələnmiş ön anamnez qeydləri və klinik məzmun idarəetməsi.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="clinician-password">Həkim giriş şifrəsi</Label>
            <Input
              id="clinician-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Şifrəni daxil edin"
              aria-invalid={Boolean(error)}
              required
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] border border-danger-fg/30 bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-fg"
            >
              {error}
            </div>
          )}

          <Button type="submit" disabled={submitting} className="w-full">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Yoxlanılır...' : 'Daxil ol'}</span>
          </Button>
        </form>
      </div>

      <div className="text-center">
        <NextLink
          href="/"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>İctimai sayta qayıt</span>
        </NextLink>
      </div>
    </div>
  );
}
