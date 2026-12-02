import 'dotenv/config';
import { closeDb } from '@/lib/db/client';
import { inspectClinicRecords, type InspectedIntake } from './lib/clinic-ops';

function parseArgs(argv: string[]) {
  let refCode: string | undefined;
  let redFlagsOnly = false;
  let asJson = false;
  let limit = 20;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--ref' && argv[i + 1]) {
      refCode = argv[++i];
    } else if (arg === '--red-flags') {
      redFlagsOnly = true;
    } else if (arg === '--json') {
      asJson = true;
    } else if (arg === '--limit' && argv[i + 1]) {
      const parsed = Number(argv[++i]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 100) {
        limit = parsed;
      }
    }
  }

  return { refCode, redFlagsOnly, asJson, limit };
}

function printIntakeBlock(intake: InspectedIntake, indent = '  ') {
  console.log(
    `${indent}Intake [${intake.source}] (${intake.specialtySlug}, v=${intake.schemaVersion}, consent=${intake.consentVersion})`
  );
  console.log(
    `${indent}  Age: ${intake.answers.ageBand} | Complaint: ${intake.answers.chiefComplaintCategory} | Duration: ${intake.answers.symptomDuration} | Severity: ${intake.answers.symptomSeverity}/10`
  );
  if (intake.answers.clinicalNotes) {
    console.log(`${indent}  Notes: ${intake.answers.clinicalNotes}`);
  }
  if (intake.aiAssessment) {
    const ai = intake.aiAssessment;
    const redFlagTag = ai.redFlagCount > 0 ? ` [RED FLAGS: ${ai.redFlagCount}]` : '';
    console.log(
      `${indent}  AI Clinical Brief: status=${ai.status} provider=${ai.provider}/${ai.modelName ?? '-'}${redFlagTag}${ai.errorCode ? ` error=${ai.errorCode}` : ''}`
    );
    if (ai.brief) {
      console.log(`${indent}    Summary (${ai.outputLocale}): ${ai.brief.clinicalSummary}`);
      if (ai.brief.redFlags.length > 0) {
        for (const flag of ai.brief.redFlags) {
          console.log(`${indent}    ! [${flag.urgency}] ${flag.finding} — ${flag.reason}`);
        }
      }
      console.log(
        `${indent}    Differentials: ${ai.brief.differentialConsiderations.map((d) => d.condition).join(', ')}`
      );
      console.log(`${indent}    Disclaimer: ${ai.brief.mandatoryDisclaimer}`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = await inspectClinicRecords({
    refCode: args.refCode,
    redFlagsOnly: args.redFlagsOnly,
    limit: args.limit,
  });

  if (args.asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log('========================================================================');
  console.log('CLINICIAN-ONLY INSPECTION REPORT (DECRYPTED LOCALLY — DO NOT SHARE)');
  console.log(`Notice: ${report.clinicianDisclaimer}`);
  console.log(`Generated: ${report.generatedAt}`);
  console.log('========================================================================\n');

  console.log(`Appointments (${report.appointments.length}):`);
  if (report.appointments.length === 0) {
    console.log('  (none)');
  }
  for (const appt of report.appointments) {
    console.log(
      `- ${appt.referenceCode} [${appt.status}] ${appt.preferredDate} (${appt.preferredTimeWindow}) | ${appt.locationName} (${appt.city})`
    );
    console.log(
      `  Patient: ${appt.patientName} | Phone: ${appt.patientPhone} | Locale: ${appt.patientLocale}`
    );
    if (appt.intake) {
      printIntakeBlock(appt.intake, '  ');
    }
  }

  console.log(`\nStandalone Pre-Visit Intakes (${report.standaloneIntakes.length}):`);
  if (report.standaloneIntakes.length === 0) {
    console.log('  (none)');
  }
  for (const intake of report.standaloneIntakes) {
    console.log(
      `- Intake ${intake.id} | Patient: ${intake.patientName ?? '-'} | Phone: ${intake.patientPhone ?? '-'}${intake.referenceCodeProvided ? ` | Ref provided: ${intake.referenceCodeProvided}` : ''}`
    );
    printIntakeBlock(intake, '  ');
  }
}

main()
  .then(async () => {
    await closeDb();
  })
  .catch(async (error) => {
    console.error('clinic:inspect failed:', error);
    await closeDb();
    process.exit(1);
  });
