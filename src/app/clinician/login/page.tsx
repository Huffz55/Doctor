import NextLink from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ClinicianLoginForm } from '@/components/clinician/clinician-login-form';
import { getClinicianSession } from '@/lib/auth/clinician-session';

export const dynamic = 'force-dynamic';

export default async function ClinicianLoginPage() {
  const session = await getClinicianSession();
  if (session) {
    redirect('/clinician');
  }

  return (
    <main className="grid min-h-screen grid-cols-1 bg-canvas lg:grid-cols-2">
      {/* Left Architectural Brand Panel — Deep Petrol with subtle radial glow */}
      <section
        aria-label="Dr. Pərviz Dadaşov"
        className="clinician-login-panel relative flex flex-col justify-between overflow-hidden px-6 py-9 text-on-anchor sm:px-12 lg:min-h-screen lg:px-14 lg:py-14 xl:px-20 xl:py-16"
      >
        <div className="flex items-center">
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-accent-warm/45 font-serif text-sm font-medium tracking-[0.14em] text-accent-warm-border"
          >
            PD
          </span>
        </div>

        <div className="my-8 space-y-4 lg:my-0">
          <span className="block h-px w-10 bg-accent-warm/65" aria-hidden="true" />
          <h1 className="font-serif text-[clamp(1.85rem,2.8vw,2.75rem)] font-medium leading-[1.12] tracking-[-0.02em] text-on-anchor">
            Dr. Pərviz Dadaşov
            <span className="sr-only"> — Həkim Paneli</span>
          </h1>
          <p className="text-sm tracking-[0.03em] text-on-anchor-muted sm:text-[15px]">
            Dermatovenerologiya · Trixologiya · Lazer
          </p>
        </div>

        <p className="border-t border-on-anchor/14 pt-5 text-xs tracking-[0.06em] text-on-anchor-muted/90 uppercase">
          Məlhəm Beynəlxalq Hospital · Bakı
        </p>
      </section>

      {/* Right Frameless Warm Porcelain Login Canvas */}
      <section className="flex flex-col justify-between bg-canvas px-6 py-10 sm:px-12 lg:min-h-screen lg:px-16 lg:py-14 xl:px-24 xl:py-16">
        <div className="hidden lg:block" aria-hidden="true" />

        <div className="mx-auto w-full max-w-[380px] py-4 lg:py-0">
          <ClinicianLoginForm />
        </div>

        <div className="mx-auto w-full max-w-[380px] pt-8 lg:pt-0">
          <NextLink
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink-muted transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>İctimai sayta qayıt</span>
          </NextLink>
        </div>
      </section>
    </main>
  );
}
