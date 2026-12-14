import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { expect, test } from '@playwright/test';
import { buildFieldAad, encryptField } from '../../src/lib/crypto/aes-gcm';
import { computePhoneHmac } from '../../src/lib/crypto/blind-index';
import { getBakuIsoDate } from '../../src/lib/scheduling/clinic-dates';

const createdAppointmentIds: string[] = [];
const createdReviewAuthorPrefix = 'E2E Pasiyent';
const createdBlockedDates: string[] = [];

function getNextFutureWeekdayIso(minOffsetDays = 10): string {
  const start = new Date();
  for (let offset = minOffsetDays; offset < minOffsetDays + 14; offset++) {
    const iso = getBakuIsoDate(start, offset);
    const [y, m, d] = iso.split('-').map(Number);
    const day = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
    if (day >= 1 && day <= 5) {
      return iso;
    }
  }
  return getBakuIsoDate(start, minOffsetDays);
}

test.describe('Verified Post-Visit Reviews + Letterhead Aftercare + Blocked Dates', () => {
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
    for (const apptId of createdAppointmentIds) {
      await pool.query('DELETE FROM review_invites WHERE appointment_id = $1', [apptId]);
      await pool.query('DELETE FROM aftercare_sheets WHERE appointment_id = $1', [apptId]);
      await pool.query('DELETE FROM appointment_requests WHERE id = $1', [apptId]);
    }
    await pool.query('DELETE FROM patient_reviews WHERE author_display_name LIKE $1', [
      `${createdReviewAuthorPrefix}%`,
    ]);
    for (const d of createdBlockedDates) {
      await pool.query('DELETE FROM blocked_dates WHERE date = $1', [d]);
    }
    await pool.query(
      "DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'review_%' OR bucket_key LIKE 'aftercare_%' OR bucket_key LIKE 'appointments:%' OR bucket_key LIKE 'clinician_login:%'"
    );
    await pool.end();
  });

  test('review invite -> /review submit -> approve in /clinician -> aftercare sheet -> /care -> blocked date rejects /book', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const password = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';

    // 1. Seed a confirmed appointment for E2E
    const locRes = await pool.query(
      "SELECT id FROM practice_locations WHERE kind = 'primary_clinic' AND is_active = true LIMIT 1"
    );
    const locationId = locRes.rows[0]?.id as string;
    expect(locationId).toBeTruthy();

    const apptId = randomUUID();
    const refCode = `PRV-REV${Math.floor(1000 + Math.random() * 9000)}`;
    const patientName = 'Nigar E2E Məmmədova';
    const patientPhone = '+994505551928';
    const phoneHmac = computePhoneHmac(patientPhone);
    const visitDate = getBakuIsoDate(new Date(), 2);

    await pool.query(
      `INSERT INTO appointment_requests (
        id, reference_code, consultation_type, location_id, preferred_date,
        preferred_time_window, patient_name_enc, patient_phone_enc, patient_phone_hmac,
        phone_hash, patient_locale, status, retention_expires_at
      ) VALUES ($1, $2, 'in_clinic', $3, $4, 'morning', $5, $6, $7, $7, 'az', 'confirmed', NOW() + INTERVAL '90 days')`,
      [
        apptId,
        refCode,
        locationId,
        visitDate,
        encryptField(
          patientName,
          buildFieldAad('appointment_requests', apptId, 'patient_name_enc')
        ),
        encryptField(
          patientPhone,
          buildFieldAad('appointment_requests', apptId, 'patient_phone_enc')
        ),
        phoneHmac,
      ]
    );
    createdAppointmentIds.push(apptId);

    // 2. Log in as doctor at /clinician/login
    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.locator('#clinician-password').fill(password);
    await Promise.all([
      page.waitForURL(/\/clinician$/),
      page.locator('form button[type="submit"]').click(),
    ]);

    // 3. Generate review invite for the seeded appointment via row quick-actions menu
    await page.getByTestId(`row-actions-trigger-${refCode}`).click();
    const inviteBtn = page.getByTestId(`review-invite-btn-${refCode}`);
    await expect(inviteBtn).toBeVisible();

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/clinician/appointments/${apptId}/review-invite`) &&
          res.request().method() === 'POST'
      ),
      inviteBtn.click(),
    ]);

    const inviteReady = page.getByTestId(`review-invite-ready-${refCode}`);
    await expect(inviteReady).toBeVisible();
    const reviewPublicPath = await inviteReady.getAttribute('data-public-path');
    expect(reviewPublicPath).toMatch(/^\/az\/review\?code=/);

    // 4. Submit a verified review on /az/review?code=...
    const reviewAuthor = `${createdReviewAuthorPrefix} ${Math.floor(100 + Math.random() * 900)}`;
    await page.goto(reviewPublicPath!, { waitUntil: 'load' });
    await expect(page.getByTestId('patient-review-form')).toBeVisible();
    await page.getByTestId('review-star-5').click();
    await page.getByTestId('patient-review-name').fill(reviewAuthor);
    await page
      .getByTestId('patient-review-quote')
      .fill('Çox səliqəli klinika və peşəkar dermatoloji yanaşma, təşəkkür edirəm.');

    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/reviews/submit') && res.request().method() === 'POST'
      ),
      page.getByTestId('patient-review-submit').click(),
    ]);

    await expect(page.getByTestId('review-submit-success')).toContainText(
      'Rəyiniz üçün təşəkkür edirik. Yoxlandıqdan sonra saytda yerləşdiriləcək.'
    );

    // Re-opening same invite must fail as already used
    await page.goto(reviewPublicPath!, { waitUntil: 'load' });
    await expect(page.getByTestId('review-invite-error')).toBeVisible();

    // 5. Approve pending review in /clinician -> Məzmun -> Pasiyent rəyləri
    await page.goto('/clinician', { waitUntil: 'load' });
    await page.getByRole('tab', { name: /Məzmun/i }).click();
    await page.getByRole('tab', { name: /Pasiyent rəyləri/i }).click();

    const pendingQueue = page.getByTestId('pending-reviews-queue');
    await expect(pendingQueue).toBeVisible();
    await expect(pendingQueue).toContainText(reviewAuthor);

    const approveBtn = pendingQueue.getByRole('button', { name: 'Yayımla' }).first();
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/clinician/reviews/') && res.request().method() === 'PATCH'
      ),
      approveBtn.click(),
    ]);

    const publishedRow = await pool.query(
      'SELECT is_published, is_verified_visit, source FROM patient_reviews WHERE author_display_name = $1 LIMIT 1',
      [reviewAuthor]
    );
    expect(publishedRow.rows[0]).toMatchObject({
      is_published: true,
      is_verified_visit: true,
      source: 'patient_invite',
    });

    // 6. Create an aftercare sheet for the seeded appointment & load /az/care?code=...
    await page.getByRole('tab', { name: /Qəbullar/i }).click();
    await page.getByTestId(`expand-appointment-${refCode}`).click();
    await page.getByTestId(`open-aftercare-${refCode}`).click();

    await expect(page.getByTestId('aftercare-modal')).toBeVisible();
    await page.getByTestId('aftercare-template-select').selectOption('dermoscopy_mole_monitoring');
    await page
      .getByTestId('aftercare-next-step-input')
      .fill('Növbəti dermatoskopiya 6 ay sonra planlaşdırılır.');

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/clinician/appointments/${apptId}/aftercare`) &&
          res.request().method() === 'POST'
      ),
      page.getByTestId('aftercare-save-btn').click(),
    ]);

    const aftercareActions = page.getByTestId('aftercare-created-actions');
    await expect(aftercareActions).toBeVisible();
    const carePublicPath = await aftercareActions.getAttribute('data-public-path');
    expect(carePublicPath).toMatch(/^\/az\/care\?code=/);

    await page.goto(carePublicPath!, { waitUntil: 'load' });
    const letterhead = page.getByTestId('aftercare-letterhead');
    await expect(letterhead).toBeVisible();
    await expect(letterhead).toContainText('Dermatoskopiya və xal müşahidəsi');
    await expect(letterhead).toContainText('Növbəti dermatoskopiya 6 ay sonra planlaşdırılır.');
    // Zero patient PII on public /care
    const letterheadText = await letterhead.innerText();
    expect(letterheadText).not.toContain(patientName);
    expect(letterheadText).not.toContain('5551928');

    // 7. Block a future weekday in /clinician -> Qəbul cədvəli and verify /az/book rejects it
    const targetBlockedDate = getNextFutureWeekdayIso(12);
    createdBlockedDates.push(targetBlockedDate);

    await page.goto('/clinician', { waitUntil: 'load' });
    await page.getByRole('tab', { name: /Qəbul cədvəli/i }).click();
    await expect(page.getByTestId('blocked-dates-section')).toBeVisible();

    await page.getByTestId('blocked-start-date-input').fill(targetBlockedDate);
    await page.getByTestId('blocked-scope-select').selectOption('baku');
    await page.getByTestId('blocked-reason-input').fill('Beynəlxalq konqres');

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/clinician/blocked-dates') && res.request().method() === 'POST'
      ),
      page.getByTestId('blocked-add-btn').click(),
    ]);

    await expect(page.getByTestId(`blocked-date-row-${targetBlockedDate}`)).toBeVisible();

    // Open /az/book and select the blocked date -> inline message + disabled submit
    await page.goto('/az/book', { waitUntil: 'load' });
    await page.locator('#booking-date').fill(targetBlockedDate);

    const blockedNotice = page.getByTestId('booking-blocked-date-notice');
    await expect(blockedNotice).toBeVisible();
    await expect(blockedNotice).toContainText(
      'Seçilən tarixdə qəbul aparılmır, zəhmət olmasa başqa tarix seçin'
    );
    await expect(page.getByTestId('booking-submit-btn')).toBeDisabled();

    // Server-side 409 enforcement on POST /api/appointments
    const apiRes = await page.request.post('/api/appointments', {
      headers: {
        origin: new URL(page.url()).origin,
        'content-type': 'application/json',
      },
      data: {
        patientName: 'Test Pasiyent',
        patientPhone: '+994501112233',
        consultationType: 'in_clinic',
        locationId,
        specialtyId: null,
        regionalVisitDateId: null,
        preferredDate: targetBlockedDate,
        preferredTimeWindow: 'morning',
        locale: 'az',
        turnstileToken: 'dev-bypass-token',
      },
    });
    expect(apiRes.status()).toBe(409);
    const apiJson = (await apiRes.json()) as { ok: boolean; code: string; message?: string };
    expect(apiJson.code).toBe('DATE_BLOCKED');
  });
});
