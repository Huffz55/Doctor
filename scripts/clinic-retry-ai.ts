import 'dotenv/config';
import { closeDb } from '@/lib/db/client';
import { retryAiAssessmentForIntake } from './lib/clinic-ops';

function parseIntakeId(argv: string[]): string | null {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--intake' && argv[i + 1]) {
      return argv[i + 1] ?? null;
    }
  }
  return null;
}

async function main() {
  const intakeId = parseIntakeId(process.argv.slice(2));
  if (!intakeId) {
    console.error('Usage: npm run clinic:retry-ai -- --intake <intake-uuid>');
    process.exit(1);
  }

  const result = await retryAiAssessmentForIntake({ intakeSubmissionId: intakeId });
  console.log(JSON.stringify(result, null, 2));
}

main()
  .then(async () => {
    await closeDb();
  })
  .catch(async (error) => {
    console.error('clinic:retry-ai failed:', error);
    await closeDb();
    process.exit(1);
  });
