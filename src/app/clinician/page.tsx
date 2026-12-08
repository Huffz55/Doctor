import { ClinicianStudio } from '@/components/clinician/clinician-studio';
import { requireClinicianSession } from '@/lib/auth/clinician-session';
import { getClinicianDashboardData } from '@/modules/clinician';
import { getIntakeSchema } from '@/modules/intake';

export const dynamic = 'force-dynamic';

export default async function ClinicianDashboardPage() {
  const session = await requireClinicianSession();

  const [initialData, intakeSchema] = await Promise.all([
    getClinicianDashboardData(undefined, session.role),
    Promise.resolve(getIntakeSchema()),
  ]);

  return <ClinicianStudio initialData={initialData} intakeSchema={intakeSchema} />;
}
