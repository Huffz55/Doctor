import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { Pool } from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const createdReferenceCodes: string[] = [];
const createdIntakeIds: string[] = [];

async function waitForTurnstileReady(page: Page): Promise<void> {
  // Wait for Cloudflare's Turnstile test widget to populate its response input
  await page.waitForFunction(
    () => {
      const input = document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]');
      return Boolean(input && input.value.length > 0);
    },
    undefined,
    { timeout: 20_000 }
  );
}

test.describe('Booking -> Optional Intake -> Encrypted DB & CLI Roundtrip (Production CSP)', () => {
  let pool: Pool;

  test.beforeAll(() => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required for E2E database verification');
    }
    pool = new Pool({ connectionString: databaseUrl });
  });

  test.afterAll(async () => {
    if (!pool) return;
    // Remove only E2E test rows created in this run
    for (const intakeId of createdIntakeIds) {
      await pool.query('DELETE FROM ai_assessments WHERE intake_submission_id = $1', [intakeId]);
      await pool.query('DELETE FROM intake_submissions WHERE id = $1', [intakeId]);
    }
    for (const refCode of createdReferenceCodes) {
      await pool.query(
        'DELETE FROM ai_assessments WHERE intake_submission_id IN (SELECT id FROM intake_submissions WHERE appointment_request_id IN (SELECT id FROM appointment_requests WHERE reference_code = $1))',
        [refCode]
      );
      await pool.query(
        'DELETE FROM intake_submissions WHERE appointment_request_id IN (SELECT id FROM appointment_requests WHERE reference_code = $1)',
        [refCode]
      );
      await pool.query('DELETE FROM appointment_requests WHERE reference_code = $1', [refCode]);
    }
    await pool.query(
      "DELETE FROM rate_limit_buckets WHERE bucket_key LIKE '%127.0.0.1%' OR bucket_key LIKE '%::1%'"
    );
    await pool.end();
  });

  test('20-second booking -> PRV-XXXXXX confirmation -> optional Step 2 intake -> encrypted DB + clinic:inspect CLI', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const telemetry = await attachStrictTelemetry(page);

    await page.goto('/book', { waitUntil: 'load' });

    // Clean distraction-free /book: zero sidebar, unified 3-column City + Custom Calendar + Time Window bar
    await expect(page.locator('main aside')).toHaveCount(0);
    await expect(page.getByTestId('booking-filter-bar')).toBeVisible();
    await expect(page.getByTestId('booking-city-filter')).toBeVisible();
    await expect(page.getByTestId('booking-time-filter')).toBeVisible();
    await expect(page.locator('label[for="booking-location"]')).toHaveText('Şəhər');
    await expect(page.getByTestId('booking-specialty-filter')).toHaveCount(0);
    await expect(page.getByTestId('booking-date-button')).toBeVisible();
    const aiToggle = page.getByTestId('booking-ai-toggle');
    await expect(aiToggle).toBeVisible();
    await expect(aiToggle.locator('svg')).toHaveCount(1);

    // Custom localized Azerbaijani calendar popover opens, shows localized weekdays, and selects cleanly
    await page.getByTestId('booking-date-button').click();
    const calendarPopover = page.getByTestId('clinic-date-picker-popover');
    await expect(calendarPopover).toBeVisible();
    await expect(calendarPopover).toContainText('Be');
    await expect(calendarPopover).toContainText('Sabah');
    await page.keyboard.press('Escape');
    await expect(calendarPopover).toBeHidden();

    // Step 1 must NOT require a consent checkbox or medical questionnaire
    await expect(page.getByRole('checkbox')).toHaveCount(0);

    // Wait for live Cloudflare Turnstile test widget to resolve under strict CSP
    await waitForTurnstileReady(page);

    await page.locator('#booking-name').fill('Nigar E2E Həsənova');
    await page.locator('#booking-phone').fill('050 712 88 99');

    const [bookingRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/appointments') && res.request().method() === 'POST'
      ),
      page.locator('form button[type="submit"]').click(),
    ]);

    expect(bookingRes.status()).toBe(201);
    const bookingJson = (await bookingRes.json()) as {
      ok: boolean;
      data: { referenceCode: string; intakeLinkToken: string };
    };
    expect(bookingJson.ok).toBe(true);
    expect(bookingJson.data.referenceCode).toMatch(/^PRV-\d{6}$/);
    const referenceCode = bookingJson.data.referenceCode;
    createdReferenceCodes.push(referenceCode);

    // Confirmation screen shows reference code, clickable Anamnez anketi link, and 1-click Google Calendar link
    const refLocator = page.getByTestId('appointment-reference-code');
    await expect(refLocator).toHaveText(referenceCode);

    const anamnezLink = page.getByTestId('confirmation-anamnez-link');
    await expect(anamnezLink).toBeVisible();
    await expect(anamnezLink).toHaveAttribute('href', new RegExp(`/intake\\?ref=${referenceCode}`));

    const gcalLink = page.getByTestId('add-to-google-calendar-link');
    await expect(gcalLink).toBeVisible();
    await expect(gcalLink).toHaveAttribute('href', /calendar\.google\.com\/calendar\/render/);

    // Click optional Step 2 intake CTA
    const startIntakeBtn = page.getByRole('button', { name: /Ön anamnez anketini doldur/i });
    await expect(startIntakeBtn).toBeVisible();
    await startIntakeBtn.click();

    // Step 1 of intake: pick affected area and proceed
    await page.getByRole('button', { name: 'Üz' }).click();
    await page.getByRole('button', { name: 'Növbəti addım' }).click();

    // Step 2 -> Step 3
    await page.getByRole('button', { name: 'Növbəti addım' }).click();

    // Step 3: wait for Turnstile widget inside intake form, fill clinical notes, check explicit versioned consent
    await page.locator('#field-notes').fill('Yanaq nahiyəsində qızartı 2 həftədir davam edir.');
    await page.getByRole('checkbox').click();
    await waitForTurnstileReady(page);

    const [intakeRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/intake') && res.request().method() === 'POST'
      ),
      page.locator('form button[type="submit"]').click(),
    ]);

    expect(intakeRes.status()).toBe(201);
    const intakeRawText = await intakeRes.text();
    const intakeJson = JSON.parse(intakeRawText) as {
      ok: boolean;
      data: { intakeId: string; status: string };
    };
    expect(intakeJson.ok).toBe(true);
    expect(intakeJson.data.status).toBe('received');
    createdIntakeIds.push(intakeJson.data.intakeId);

    // Security invariant: ZERO AI fields in HTTP response or patient DOM
    expect(intakeRawText).not.toMatch(/clinicalSummary|differential|redFlags|aiAssessment/i);
    await expect(page.getByTestId('intake-success-card')).toBeVisible();
    const finalDomText = await page.locator('body').innerText();
    expect(finalDomText).not.toMatch(/clinicalSummary|differential|redFlags|PII_GUARD/i);

    // Verify encrypted DB storage & burned single-use intake token
    const apptRow = await pool.query(
      'SELECT id, patient_name_enc, patient_phone_enc, intake_link_token_hash FROM appointment_requests WHERE reference_code = $1',
      [referenceCode]
    );
    expect(apptRow.rows).toHaveLength(1);
    const appt = apptRow.rows[0] as {
      id: string;
      patient_name_enc: string;
      patient_phone_enc: string;
      intake_link_token_hash: string | null;
    };
    expect(appt.patient_name_enc).toMatch(/^v1:/);
    expect(appt.patient_name_enc).not.toContain('Nigar');
    expect(appt.patient_phone_enc).toMatch(/^v1:/);
    expect(appt.patient_phone_enc).not.toContain('712');
    expect(appt.intake_link_token_hash).toBeNull();

    const intakeRow = await pool.query(
      'SELECT id, appointment_request_id, consent_version, answers_enc FROM intake_submissions WHERE id = $1',
      [intakeJson.data.intakeId]
    );
    expect(intakeRow.rows).toHaveLength(1);
    const intakeDb = intakeRow.rows[0] as {
      appointment_request_id: string | null;
      consent_version: string;
      answers_enc: string;
    };
    expect(intakeDb.appointment_request_id).toBe(appt.id);
    expect(intakeDb.consent_version).toBe('2026-12-v1');
    expect(intakeDb.answers_enc).toMatch(/^v1:/);
    expect(intakeDb.answers_enc).not.toContain('Yanaq');

    // Wait briefly for Next.js after() async AI pipeline row to settle
    await expect
      .poll(
        async () => {
          const aiRow = await pool.query(
            'SELECT status FROM ai_assessments WHERE intake_submission_id = $1',
            [intakeJson.data.intakeId]
          );
          return aiRow.rows[0]?.status ?? null;
        },
        { timeout: 25_000 }
      )
      .toMatch(/completed|skipped|failed/);

    // Verify authorized clinician CLI decrypts appointment + linked intake + disclaimer
    const cliOutput = execFileSync(
      process.platform === 'win32' ? 'cmd.exe' : 'npx',
      process.platform === 'win32'
        ? ['/c', 'npx', 'tsx', 'scripts/clinic-inspect.ts', '--ref', referenceCode]
        : ['tsx', 'scripts/clinic-inspect.ts', '--ref', referenceCode],
      {
        cwd: process.cwd(),
        encoding: 'utf8',
      }
    );
    expect(cliOutput).toContain(referenceCode);
    expect(cliOutput).toContain('Nigar E2E Həsənova');
    expect(cliOutput).toContain('+994507128899');

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Standalone /intake accepts non-existent referenceCodeProvided without enumeration error', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const telemetry = await attachStrictTelemetry(page);

    await page.goto('/intake?specialty=dermatologiya', { waitUntil: 'load' });

    await page.locator('#intake-name').fill('Tural E2E Quliyev');
    await page.locator('#intake-phone').fill('070 555 44 33');
    await page.locator('#intake-ref').fill('PRV-999999');
    await page.getByRole('button', { name: 'Baş dərisi / Saç' }).click();
    await page.getByRole('button', { name: 'Növbəti addım' }).click();

    await page.getByRole('button', { name: 'Növbəti addım' }).click();

    await page.getByRole('checkbox').click();
    await waitForTurnstileReady(page);

    const [intakeRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/intake') && res.request().method() === 'POST'
      ),
      page.locator('form button[type="submit"]').click(),
    ]);

    // Zero reference-code enumeration: non-existent PRV-999999 succeeds cleanly
    expect(intakeRes.status()).toBe(201);
    const json = (await intakeRes.json()) as {
      ok: boolean;
      data: { intakeId: string; status: string };
    };
    expect(json.ok).toBe(true);
    expect(json.data.status).toBe('received');
    createdIntakeIds.push(json.data.intakeId);

    await expect(page.getByTestId('intake-success-card')).toBeVisible();

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
