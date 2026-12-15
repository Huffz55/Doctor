import { notFound } from 'next/navigation';
import { PatientDossierFocusView } from '@/components/clinician/patient-dossier-focus-view';
import { requireClinicianSession } from '@/lib/auth/clinician-session';
import { getClinicianAppointmentDetail } from '@/modules/clinician';
import { getIntakeSchema } from '@/modules/intake';

export const dynamic = 'force-dynamic';

export default async function ClinicianAppointmentFocusPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireClinicianSession();
  const { id } = await params;

  const [detail, intakeSchema] = await Promise.all([
    getClinicianAppointmentDetail(id, session.role),
    Promise.resolve(getIntakeSchema()),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <PatientDossierFocusView
      role={detail.role}
      initialAppointment={detail.appointment}
      relatedVisits={detail.relatedVisits}
      intakeSchema={intakeSchema}
      clinicianDisclaimer={detail.clinicianDisclaimer}
    />
  );
}
