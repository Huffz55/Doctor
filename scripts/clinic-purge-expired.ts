import 'dotenv/config';
import { closeDb } from '@/lib/db/client';
import { purgeExpiredClinicRecords } from './lib/clinic-ops';

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');

  const summary = await purgeExpiredClinicRecords({ dryRun });
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .then(async () => {
    await closeDb();
  })
  .catch(async (error) => {
    console.error('clinic:purge-expired failed:', error);
    await closeDb();
    process.exit(1);
  });
