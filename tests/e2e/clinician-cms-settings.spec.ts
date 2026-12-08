import 'dotenv/config';
import { Pool } from 'pg';
import { expect, test } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const TEST_HOURS = '09:30–17:00';
const TEST_BANNER_AZ = '20–24 mart tarixlərində klinika bayram cədvəli ilə işləyir';
const TEST_REVIEW_AUTHOR = 'E2E Səbinə R.';
const TEST_REVIEW_QUOTE =
  'Müayinə çox diqqətli və sakit keçdi, bütün müalicə mərhələləri aydın izah olundu.';

test.describe('Dynamic Clinic Settings, Live Reviews CMS & Before/After Slider', () => {
  let pool: Pool;
  let originalSettings: Record<string, unknown> | null = null;

  test.beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required for E2E verification');
    }
    pool = new Pool({ connectionString: databaseUrl });

    const existing = await pool.query("SELECT * FROM clinic_settings WHERE id = 'default' LIMIT 1");
    if (existing.rows[0]) {
      originalSettings = existing.rows[0] as Record<string, unknown>;
    }
  });

  test.afterAll(async () => {
    if (!pool) return;
    await pool.query('DELETE FROM patient_reviews WHERE author_display_name = $1', [
      TEST_REVIEW_AUTHOR,
    ]);
    if (originalSettings) {
      await pool.query(
        `UPDATE clinic_settings SET
          weekday_hours = $1,
          announcement_enabled = $2,
          announcement_text = $3,
          announcement_tone = $4,
          show_before_after = $5,
          enable_photo_intake = $6,
          enable_online_consultation = $7,
          enable_self_check_tools = $8,
          updated_at = NOW()
        WHERE id = 'default'`,
        [
          originalSettings.weekday_hours,
          originalSettings.announcement_enabled,
          JSON.stringify(originalSettings.announcement_text),
          originalSettings.announcement_tone,
          originalSettings.show_before_after,
          originalSettings.enable_photo_intake,
          originalSettings.enable_online_consultation,
          originalSettings.enable_self_check_tools,
        ]
      );
    } else {
      await pool.query("DELETE FROM clinic_settings WHERE id = 'default'");
    }
    await pool.query(
      "DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'clinician_login:%' OR bucket_key LIKE 'clinician_article_translate:%'"
    );
    await pool.end();
  });

  test('Updates clinic hours, announcement banner, showBeforeAfter, adds a review, verifies live on / and /cases, then restores defaults', async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000);
    const password = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';
    const telemetry = await attachStrictTelemetry(page);

    // Verify unauthorized access to new clinician APIs returns 401
    for (const endpoint of [
      '/api/clinician/settings',
      '/api/clinician/reviews',
      '/api/clinician/faqs',
      '/api/clinician/cases',
    ]) {
      const res = await request.get(endpoint);
      expect(res.status(), `${endpoint} should return 401`).toBe(401);
    }

    // Log in at laptop viewport (1280x620)
    await page.setViewportSize({ width: 1280, height: 620 });
    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.locator('#clinician-password').fill(password);
    await Promise.all([
      page.waitForURL(/\/clinician$/),
      page.locator('form button[type="submit"]').click(),
    ]);

    // Confirm 4 clean top tabs fit without horizontal overflow
    for (const tabName of ['Qəbullar', 'Məzmun', 'Qəbul cədvəli', 'Klinika ayarları']) {
      await expect(page.getByRole('tab', { name: new RegExp(tabName, 'i') })).toBeVisible();
    }
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    // 1. Update Baku working hours + enable announcement banner + enable showBeforeAfter
    await page.getByRole('tab', { name: /Klinika ayarları/i }).click();
    await expect(page.getByTestId('clinic-settings-form')).toBeVisible();

    const hoursInput = page.locator('#settings-weekday-hours');
    const originalHours = await hoursInput.inputValue();
    await hoursInput.fill(TEST_HOURS);

    const announcementCheckbox = page.locator('#settings-announcement-enabled');
    if ((await announcementCheckbox.getAttribute('aria-checked')) !== 'true') {
      await announcementCheckbox.click();
    }
    await page.locator('#settings-announcement-text').fill(TEST_BANNER_AZ);

    const beforeAfterCheckbox = page.locator('#settings-show-before-after');
    const originalShowBeforeAfter =
      (await beforeAfterCheckbox.getAttribute('aria-checked')) === 'true';
    if (!originalShowBeforeAfter) {
      await beforeAfterCheckbox.click();
    }

    const [saveSettingsRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/clinician/settings') && res.request().method() === 'PATCH'
      ),
      page.getByTestId('save-clinic-settings-btn').click(),
    ]);
    expect(saveSettingsRes.status()).toBe(200);
    await expect(page.getByTestId('clinic-settings-saved')).toBeVisible();

    // 2. Add a live patient review under Məzmun -> Pasiyent rəyləri
    await page.getByRole('tab', { name: /Məzmun/i }).click();
    await page.getByRole('tab', { name: /Pasiyent rəyləri/i }).click();
    await page.getByTestId('new-review-btn').click();

    await page.locator('#review-author').fill(TEST_REVIEW_AUTHOR);
    await page.locator('#review-quote').fill(TEST_REVIEW_QUOTE);

    const [createReviewRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/clinician/reviews') && res.request().method() === 'POST'
      ),
      page.getByTestId('review-editor-form').locator('button[type="submit"]').click(),
    ]);
    expect(createReviewRes.status()).toBe(201);
    await expect(page.locator('main')).toContainText(TEST_REVIEW_AUTHOR);

    // 3. Confirm live reflection on Home (/)
    await page.goto('/', { waitUntil: 'load' });
    const banner = page.getByTestId('clinic-announcement-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(TEST_BANNER_AZ);
    await expect(page.locator('main')).toContainText(TEST_HOURS);
    await expect(page.locator('main')).toContainText(TEST_REVIEW_AUTHOR);
    await expect(page.locator('main')).toContainText(TEST_REVIEW_QUOTE);

    // Verify /cases renders interactive Before/After slider cleanly when enabled
    await page.goto('/cases', { waitUntil: 'load' });
    const firstVisual = page.getByTestId('before-after-visual').first();
    await expect(firstVisual).toBeVisible();
    expect(await firstVisual.getAttribute('data-revealed')).toBe('false');

    await firstVisual.getByRole('button', { name: /Nəticəni göstər/i }).click();
    expect(await firstVisual.getAttribute('data-revealed')).toBe('true');

    const sliderHandle = firstVisual.getByTestId('before-after-slider-handle');
    await expect(sliderHandle).toBeVisible();
    await sliderHandle.focus();
    await page.keyboard.press('ArrowRight');
    expect(await sliderHandle.getAttribute('aria-valuenow')).toBe('55');

    // 4. Clean up via UI so Next.js data cache is cleanly invalidated back to seeded defaults
    await page.goto('/clinician', { waitUntil: 'load' });
    await page.getByRole('tab', { name: /Məzmun/i }).click();
    await page.getByRole('tab', { name: /Pasiyent rəyləri/i }).click();
    const reviewRow = page.locator('[data-testid^="clinician-review-"]', {
      hasText: TEST_REVIEW_AUTHOR,
    });
    await expect(reviewRow).toBeVisible();
    const [deleteReviewRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/clinician/reviews/') && res.request().method() === 'DELETE'
      ),
      reviewRow.getByRole('button', { name: 'Sil' }).click(),
    ]);
    expect(deleteReviewRes.status()).toBe(200);

    await page.getByRole('tab', { name: /Klinika ayarları/i }).click();
    await page.locator('#settings-weekday-hours').fill(originalHours || '09:00–16:00');
    if (
      (await page.locator('#settings-announcement-enabled').getAttribute('aria-checked')) === 'true'
    ) {
      await page.locator('#settings-announcement-enabled').click();
    }
    await page.locator('#settings-announcement-text').fill('');
    if (
      !originalShowBeforeAfter &&
      (await page.locator('#settings-show-before-after').getAttribute('aria-checked')) === 'true'
    ) {
      await page.locator('#settings-show-before-after').click();
    }
    const [restoreSettingsRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/clinician/settings') && res.request().method() === 'PATCH'
      ),
      page.getByTestId('save-clinic-settings-btn').click(),
    ]);
    expect(restoreSettingsRes.status()).toBe(200);

    // Confirm restored home has no announcement banner and original hours
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.getByTestId('clinic-announcement-banner')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(TEST_REVIEW_AUTHOR);

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
