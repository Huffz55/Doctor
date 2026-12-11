import 'dotenv/config';
import { Pool } from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const createdReferenceCodes: string[] = [];
const createdWaitlistIds: string[] = [];

async function waitForTurnstileReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const inputs = document.querySelectorAll<HTMLInputElement>(
        'input[name="cf-turnstile-response"]'
      );
      return Array.from(inputs).some((input) => input.value.length > 0);
    },
    undefined,
    { timeout: 20_000 }
  );
}

function getFutureWeekdayIso(daysAhead: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

test.describe('Patient Status Tracker, Calendar Export & Regional Waitlist', () => {
  let pool: Pool;

  test.beforeAll(() => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required for E2E verification');
    }
    pool = new Pool({ connectionString: databaseUrl });
  });

  test.afterAll(async () => {
    if (!pool) return;
    for (const refCode of createdReferenceCodes) {
      await pool.query('DELETE FROM appointment_requests WHERE reference_code = $1', [refCode]);
    }
    for (const id of createdWaitlistIds) {
      await pool.query('DELETE FROM regional_waitlist WHERE id = $1', [id]);
    }
    await pool.query(
      "DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'appointments:%' OR bucket_key LIKE 'appointment_status:%' OR bucket_key LIKE 'appointment_calendar:%' OR bucket_key LIKE 'appointment_change:%' OR bucket_key LIKE 'regional_waitlist:%' OR bucket_key LIKE 'clinician_login:%'"
    );
    await pool.end();
  });

  test('End-to-end: /status lookup, .ics calendar response, reschedule request, waitlist modal, and clinician review', async ({
    page,
    request,
  }) => {
    const telemetry = await attachStrictTelemetry(page, { allow404: true });

    // 1. Create a real appointment via /book
    await page.goto('/book', { waitUntil: 'load' });
    await page.fill('#booking-name', 'E2E Status Pasiyent');
    await page.fill('#booking-phone', '050 987 43 21');
    const initialDate = getFutureWeekdayIso(5);
    await page.fill('#booking-date', initialDate);
    await waitForTurnstileReady(page);
    await page.click('button[type="submit"]');

    const refEl = page.getByTestId('appointment-reference-code');
    await expect(refEl).toBeVisible();
    const referenceCode = (await refEl.innerText()).trim();
    expect(referenceCode).toMatch(/^PRV-\d{6}$/);
    createdReferenceCodes.push(referenceCode);

    // 2. Navigate to /status and verify wrong last-4 is rejected cleanly
    await page.goto(`/status?ref=${encodeURIComponent(referenceCode)}`, { waitUntil: 'load' });
    await page.fill('#status-phone-last4', '9999');
    await page.click('button[type="submit"]');
    await expect(page.locator('main [role="alert"]')).toBeVisible();

    // 3. Correct last-4 digits shows status card
    await page.fill('#status-phone-last4', '4321');
    await page.click('button[type="submit"]');
    const statusCard = page.getByTestId('status-result-card');
    await expect(statusCard).toBeVisible();
    await expect(statusCard).toContainText(referenceCode);
    await expect(statusCard).toContainText('Gözləmədə');

    // 4. Verify calendar export endpoint returns valid text/calendar .ics
    const calResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/appointments/calendar') && res.request().method() === 'POST'
    );
    await page.getByTestId('add-to-calendar-button').click();
    const calResponse = await calResponsePromise;
    expect(calResponse.status()).toBe(200);
    expect(calResponse.headers()['content-type']).toContain('text/calendar');
    const icsText = await calResponse.text();
    expect(icsText).toContain('BEGIN:VCALENDAR');
    expect(icsText).toContain(referenceCode);

    // 5. Submit reschedule request inline
    await page.getByTestId('toggle-change-form-button').click();
    const requestedNewDate = getFutureWeekdayIso(12);
    await page.fill('#change-requested-date', requestedNewDate);
    await page.fill('#change-note', 'Səhər saatı daha uyğundur');
    await page.locator('form button[type="submit"]').last().click();
    await expect(page.getByTestId('change-request-success')).toBeVisible();

    // 6. Verify discreet footer link exists and submit regional waitlist via home card modal
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('footer a[href$="/status"]')).toBeVisible();

    const waitlistPostPromise = page.waitForResponse(
      (res) => res.url().includes('/api/waitlist') && res.request().method() === 'POST'
    );
    await page.getByTestId('waitlist-trigger-lenkeran').click();
    await page.fill('#waitlist-fullname', 'E2E Lənkəran Pasiyenti');
    await page.fill('#waitlist-phone', '055 321 77 88');
    await waitForTurnstileReady(page);
    await page.locator('[role="dialog"] button[type="submit"]').click();

    const waitlistRes = await waitlistPostPromise;
    expect(waitlistRes.status()).toBe(201);
    const waitlistJson = (await waitlistRes.json()) as { ok: boolean; data?: { id: string } };
    expect(waitlistJson.ok).toBe(true);
    if (waitlistJson.data?.id) {
      createdWaitlistIds.push(waitlistJson.data.id);
    }
    await expect(page.locator('[role="dialog"]')).toContainText('Sorğunuz qeydə alındı');

    // 7. Unauthenticated clinician waitlist API returns 401
    const unauthWaitlist = await request.get('/api/clinician/waitlist');
    expect(unauthWaitlist.status()).toBe(401);

    // 8. Sign into clinician studio and verify reschedule badge + regional waitlist section
    const clinicianPassword = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';

    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.fill('#clinician-password', clinicianPassword);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/clinician');

    const apptRow = page.getByTestId(`appointment-row-${referenceCode}`);
    await expect(apptRow).toBeVisible();
    await expect(page.getByTestId(`change-request-badge-${referenceCode}`)).toContainText(
      'Tarix dəyişikliyi istəyi'
    );
    await expect(apptRow).toContainText('Səhər saatı daha uyğundur');

    // Switch to Qəbul cədvəli tab and verify Gözləmə siyahısı
    await page.getByRole('tab', { name: /Qəbul cədvəli/i }).click();
    const waitlistSection = page.getByTestId('clinician-waitlist-section');
    await expect(waitlistSection).toBeVisible();
    const lenkeranGroup = page.getByTestId('waitlist-city-group-lenkeran');
    await expect(lenkeranGroup).toContainText('E2E Lənkəran Pasiyenti');
    await expect(lenkeranGroup).toContainText('+994553217788');

    // Verify WhatsApp link on newly created row & toggle Xəbər verildi
    const firstWaitlistId = createdWaitlistIds[0];
    if (firstWaitlistId) {
      const row = page.getByTestId(`waitlist-row-${firstWaitlistId}`);
      await expect(row.locator('a[href*="api.whatsapp.com/send"]')).toBeVisible();
      await row.getByRole('button', { name: 'Xəbər verildi' }).click();
      await expect(row).toContainText('Gözləyir et');
    }

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
