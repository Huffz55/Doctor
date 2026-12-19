import 'dotenv/config';
import { Pool } from 'pg';
import { expect, test } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const DOCTOR_PASSWORD = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';
const COORD_PASSWORD = process.env.COORDINATOR_PASSWORD || 'ClinicCoord2026!';

test.describe('Visual calendar, doctor analytics, vCard, social links hub, and clinic QR kit', () => {
  let pool: Pool;

  test.beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required for E2E verification');
    }
    pool = new Pool({ connectionString: databaseUrl });
    await pool.query("DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'clinician_login:%'");
  });

  test.afterAll(async () => {
    if (!pool) return;
    await pool.query("DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'clinician_login:%'");
    await pool.end();
  });

  test('Social links hub renders cleanly on mobile & desktop and vCard downloads validly', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    // Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/az/links', { waitUntil: 'load' });

    await expect(page.getByTestId('social-links-page')).toBeVisible();
    await expect(page.getByTestId('links-book-cta')).toBeVisible();
    await expect(page.getByTestId('links-vcard-btn')).toBeVisible();

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(mobileOverflow).toBe(false);

    // Desktop viewport check
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/az/links', { waitUntil: 'load' });
    await expect(page.getByTestId('social-links-page')).toBeVisible();

    // Contact page includes Add to Contacts secondary CTA
    await page.goto('/az/contact', { waitUntil: 'load' });
    await expect(page.getByTestId('contact-add-vcard-btn')).toBeVisible();

    // vCard endpoint returns valid RFC 6350 card
    const vcardRes = await page.request.get('/api/clinic/vcard');
    expect(vcardRes.status()).toBe(200);
    expect(vcardRes.headers()['content-type']).toContain('text/vcard');
    expect(vcardRes.headers()['content-disposition']).toContain('dr-perviz-dadasov.vcf');
    const vcardBody = await vcardRes.text();
    expect(vcardBody).toContain('BEGIN:VCARD');
    expect(vcardBody).toContain('END:VCARD');

    await collectCspViolations(page, telemetry);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Doctor views monthly calendar, live analytics tab, and 3 printable QR cards', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);
    await page.setViewportSize({ width: 1280, height: 720 });

    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.fill('#clinician-password', DOCTOR_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/clinician', { timeout: 10000 });

    // All 5 doctor tabs visible in the left sidebar
    const tabList = page.getByTestId('studio-sidebar-nav');
    await expect(tabList).toContainText('Qəbullar');
    await expect(tabList).toContainText('Məzmun');
    await expect(tabList).toContainText('Qəbul cədvəli');
    await expect(tabList).toContainText('Statistika');
    await expect(tabList).toContainText('Klinika ayarları');

    // Calendar view is active by default inside Qəbullar (no empty day agenda, no .ics bar, no privacy mode)
    await expect(page.getByTestId('privacy-mode-toggle')).toHaveCount(0);
    await expect(page.getByTestId('appointments-calendar-view')).toBeVisible();
    await expect(page.getByTestId('calendar-month-heading')).toBeVisible();
    await expect(page.getByTestId('calendar-day-agenda')).toHaveCount(0);
    await expect(page.getByTestId('clinician-ics-feed-bar')).toHaveCount(0);

    // Collapsible left sidebar toggles cleanly between expanded and icon-only rail
    const sidebar = page.getByTestId('studio-sidebar');
    await expect(sidebar).toHaveAttribute('data-collapsed', 'false');
    await page.getByTestId('studio-sidebar-toggle').click();
    await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    await page.getByTestId('studio-sidebar-toggle').click();
    await expect(sidebar).toHaveAttribute('data-collapsed', 'false');

    // Verify live clinician .ics subscription feed returns valid VCALENDAR
    const feedUrlRes = await page.context().request.get('/api/clinician/calendar-feed/url');
    expect(feedUrlRes.status()).toBe(200);
    const feedUrlJson = (await feedUrlRes.json()) as {
      ok: boolean;
      data?: { feedPath: string };
    };
    expect(feedUrlJson.ok).toBe(true);
    expect(feedUrlJson.data?.feedPath).toContain('/api/clinician/calendar-feed?token=');
    const icsFeedRes = await page.request.get(feedUrlJson.data!.feedPath);
    expect(icsFeedRes.status()).toBe(200);
    expect(icsFeedRes.headers()['content-type']).toContain('text/calendar');
    expect(await icsFeedRes.text()).toContain('BEGIN:VCALENDAR');

    // Navigate next month and return to Today
    const initialMonth = await page.getByTestId('calendar-month-heading').textContent();
    await page.getByTestId('calendar-next-month').click();
    await expect(page.getByTestId('calendar-month-heading')).not.toHaveText(initialMonth ?? '');
    await page.getByTestId('calendar-today-btn').click();
    await expect(page.getByTestId('calendar-month-heading')).toHaveText(initialMonth ?? '');

    // Open Statistika tab and verify live metrics
    await tabList.getByRole('tab', { name: 'Statistika' }).click();
    await expect(page.getByTestId('analytics-tab-panel')).toBeVisible();
    await expect(page.getByTestId('analytics-total-requests')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('analytics-location-breakdown')).toBeVisible();
    await expect(page.getByTestId('analytics-status-breakdown')).toBeVisible();
    await expect(page.getByTestId('analytics-waitlist-breakdown')).toBeVisible();
    await expect(page.getByTestId('analytics-reviews-card')).toBeVisible();

    // Switch range to All Time
    await page.getByTestId('analytics-range-all').click();
    await expect(page.getByTestId('analytics-total-requests')).toBeVisible();

    // Open Klinika ayarları -> verify relocated Google Calendar .ics card, then Klinika QR kartları
    await tabList.getByRole('tab', { name: 'Klinika ayarları' }).click();
    await expect(page.getByTestId('settings-google-calendar-card')).toBeVisible();
    await expect(page.getByTestId('settings-ics-feed-url')).toBeVisible();
    await expect(page.getByTestId('settings-ics-copy-btn')).toBeVisible();

    await page.getByTestId('settings-subtab-qr').click();
    await expect(page.getByTestId('clinic-qr-kit')).toBeVisible();

    for (const cardId of ['intake', 'links', 'tools']) {
      await expect(page.getByTestId(`qr-card-${cardId}`)).toBeVisible();
      await expect(page.getByTestId(`qr-svg-${cardId}`).locator('svg')).toBeVisible({
        timeout: 10000,
      });
    }

    await collectCspViolations(page, telemetry);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Coordinator cannot see Statistika tab and receives 403 from analytics API', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.fill('#clinician-password', COORD_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/clinician', { timeout: 10000 });

    const tabList = page.getByTestId('studio-sidebar-nav');
    await expect(tabList).not.toContainText('Statistika');

    // Coordinator sees calendar view by default in Qəbullar
    await expect(page.getByTestId('appointments-calendar-view')).toBeVisible();

    // Direct analytics API call returns 403 Forbidden
    const analyticsRes = await page.context().request.get('/api/clinician/analytics?range=30d');
    expect(analyticsRes.status()).toBe(403);

    await collectCspViolations(page, telemetry);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
