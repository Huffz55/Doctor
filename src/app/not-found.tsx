import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function RootNotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[1200px] flex-col items-center justify-center px-4 py-20 text-center">
      <p className="font-mono text-sm font-medium text-primary tabular-nums">404</p>
      <h1 className="mt-3 font-serif text-3xl font-medium text-ink">Səhifə tapılmadı</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
        Axtardığınız səhifə mövcud deyil və ya köçürülüb.
      </p>
      <div className="mt-6">
        <Button asChild>
          <Link href="/">Əsas səhifəyə qayıt</Link>
        </Button>
      </div>
    </main>
  );
}
