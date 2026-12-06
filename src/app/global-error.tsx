'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global application error:', error);
  }, [error]);

  return (
    <html lang="az">
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <main className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4 py-20 text-center">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-primary">
            500
          </p>
          <h1 className="mt-3 font-serif text-3xl font-medium text-ink">
            Gözlənilməz xəta baş verdi
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
            Səhifə yüklənərkən texniki xəta yarandı. Zəhmət olmasa yenidən cəhd edin.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button type="button" onClick={reset}>
              Yenidən cəhd et
            </Button>
            <Button asChild variant="secondary">
              <Link href="/">Əsas səhifəyə qayıt</Link>
            </Button>
          </div>
        </main>
      </body>
    </html>
  );
}
