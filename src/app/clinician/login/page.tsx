import { redirect } from 'next/navigation';
import { ClinicianLoginForm } from '@/components/clinician/clinician-login-form';
import { getClinicianSession } from '@/lib/auth/clinician-session';

export const dynamic = 'force-dynamic';

export default async function ClinicianLoginPage() {
  const session = await getClinicianSession();
  if (session) {
    redirect('/clinician');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-subtle px-4 py-12">
      <ClinicianLoginForm />
    </main>
  );
}
