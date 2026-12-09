import { notFound, redirect } from 'next/navigation';
import { AftercareLetterhead } from '@/components/clinical/aftercare-letterhead';
import { requireClinicianSession } from '@/lib/auth/clinician-session';
import { getClinicianAftercareSheetById } from '@/modules/aftercare';

export const dynamic = 'force-dynamic';

export default async function ClinicianAftercarePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireClinicianSession();
  if (session.role !== 'doctor') {
    redirect('/clinician');
  }

  const { id } = await params;
  const sheet = await getClinicianAftercareSheetById(id);
  if (!sheet) {
    notFound();
  }

  return <AftercareLetterhead sheet={sheet} locale="az" backHref="/clinician" />;
}
