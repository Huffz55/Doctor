import 'dotenv/config';
import { Pool } from 'pg';
import { expect, test } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const createdReferenceCodes: string[] = [];
const TEST_ARTICLE_SLUG = 'e2e-clinician-studio-muveqqeti-meqale';
const TEST_ARTICLE_TITLE = 'E2E Test Müvəqqəti Klinik Məqalə';

test.describe('Phase 2 Clinician Studio, Auth Hardening & 2x2 Regional Cards', () => {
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
    await pool.query('DELETE FROM articles WHERE slug = $1', [TEST_ARTICLE_SLUG]);
    for (const refCode of createdReferenceCodes) {
      await pool.query('DELETE FROM appointment_requests WHERE reference_code = $1', [refCode]);
    }
    await pool.query(
      "DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'clinician_login:%' OR bucket_key LIKE 'appointments:%'"
    );
    await pool.end();
  });

  test('Public polish: 2x2 regional city cards show human-readable dates, guides show xəstəliklər, and footer links to /clinician', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    const homeCards = page.getByTestId('regional-city-cards');
    await expect(homeCards).toBeVisible();
    const cardsText = await homeCards.innerText();
    expect(cardsText).toContain('Lənkəran');
    expect(cardsText).toContain('Şəki');
    expect(cardsText).toContain('Gəncə');
    expect(cardsText).toContain('Salyan');
    expect(cardsText).toContain('Şənbə');
    expect(cardsText).toContain('Bazar');
    expect(cardsText).not.toMatch(/\b202\d-\d{2}-\d{2}\b/);

    // Discreet footer link without polluting top nav
    await expect(page.locator('header nav')).not.toContainText(/Həkim girişi|Admin/i);
    const footerLink = page.locator('footer a[href="/clinician"]');
    await expect(footerLink).toBeVisible();
    await expect(footerLink).toContainText('Həkim girişi');

    // Contact page uses 2x2 city cards cleanly
    await page.goto('/contact', { waitUntil: 'load' });
    const contactCards = page.getByTestId('regional-city-cards');
    await expect(contactCards).toBeVisible();
    expect(await contactCards.innerText()).not.toMatch(/\b202\d-\d{2}-\d{2}\b/);

    // 3rd blog article title uses corrected "xəstəliklər"
    await page.goto('/guides', { waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText(
      'Dermatoloqa ən çox müraciət olunan xəstəliklər'
    );

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Unauthenticated /clinician redirects to login, API returns 401, and invalid password shows error alert', async ({
    page,
    request,
  }) => {
    const unauthApi = await request.get('/api/clinician/appointments');
    expect(unauthApi.status()).toBe(401);
    expect(unauthApi.headers()['cache-control']).toContain('no-store');
    expect(unauthApi.headers()['x-robots-tag']).toContain('noindex');

    const res = await page.goto('/clinician', { waitUntil: 'networkidle' });
    expect(res?.headers()['cache-control']).toContain('no-store');
    expect(res?.headers()['x-robots-tag']).toContain('noindex');
    await expect(page).toHaveURL(/\/clinician\/login$/);
    await expect(page.locator('h1')).toContainText('Dr. Pərviz Dadaşov — Həkim Paneli');

    await page.locator('#clinician-password').fill('WrongPassword123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('form [role="alert"]')).toContainText('Şifrə yanlışdır');
  });

  test('Authenticated login shows decrypted appointments, updates status, publishes temp article live to /guides, and cleans up', async ({
    page,
    request,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const password = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';
    const telemetry = await attachStrictTelemetry(page);

    // Seed a real encrypted appointment via /api/appointments
    const locRes = await pool.query(
      "SELECT id FROM practice_locations WHERE slug = 'baku-melhem' LIMIT 1"
    );
    const bakuId = locRes.rows[0]?.id as string;
    expect(bakuId).toBeTruthy();

    const nextDate = new Date();
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    while (nextDate.getUTCDay() === 0 || nextDate.getUTCDay() === 6) {
      nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    }
    const isoDate = nextDate.toISOString().slice(0, 10);

    const apptCreateRes = await request.post('/api/appointments', {
      headers: {
        origin: baseURL ?? 'http://localhost:3000',
      },
      data: {
        patientName: 'E2E Clinician Patient',
        patientPhone: '050 444 55 66',
        consultationType: 'in_clinic',
        locationId: bakuId,
        preferredDate: isoDate,
        preferredTimeWindow: 'morning',
        locale: 'az',
        turnstileToken: '1x00000000000000000000AA',
      },
    });
    expect(apptCreateRes.status()).toBe(201);
    const createdJson = (await apptCreateRes.json()) as {
      ok: boolean;
      data: { referenceCode: string };
    };
    const refCode = createdJson.data.referenceCode;
    createdReferenceCodes.push(refCode);

    // Log in cleanly
    await page.goto('/clinician/login', { waitUntil: 'networkidle' });
    await page.locator('#clinician-password').fill(password);
    await Promise.all([
      page.waitForURL(/\/clinician$/),
      page.locator('form button[type="submit"]').click(),
    ]);

    // Default view is Təqvim (Calendar); privacy mode toggle is removed; switch to Siyahı (List) to verify rows & full-screen dossier
    await expect(page.getByTestId('privacy-mode-toggle')).toHaveCount(0);
    await expect(page.getByTestId('appointments-calendar-view')).toBeVisible();
    await page.getByTestId('appointments-view-list').click();

    const apptRow = page.getByTestId(`appointment-row-${refCode}`);
    await expect(apptRow).toBeVisible();
    await expect(apptRow).toContainText('E2E Clinician Patient');

    // Clicking the list row opens the full-screen patient dossier dialog
    await apptRow.getByTestId(`appointment-row-trigger-${refCode}`).click();
    await expect(page.getByTestId('patient-dossier-drawer')).toBeVisible();
    await expect(page.getByTestId('patient-dossier-back')).toBeVisible();
    const drawer = page.getByTestId(`patient-dossier-${refCode}`);
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('E2E Clinician Patient');
    await expect(drawer).toContainText('+994504445566');

    const waLink = drawer.getByTestId(`drawer-whatsapp-confirm-${refCode}`);
    await expect(waLink).toBeVisible();
    const waHref = await waLink.getAttribute('href');
    expect(decodeURIComponent(waHref ?? '')).toContain(refCode);

    const [statusPatchRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/clinician/appointments/') && res.request().method() === 'PATCH'
      ),
      drawer.getByTestId(`drawer-status-confirmed-${refCode}`).click(),
    ]);
    expect(statusPatchRes.status()).toBe(200);
    await expect(drawer).toContainText('Təsdiqlənmiş');

    // Full-page focus dossier link inside drawer opens dedicated single-patient page (-> ← Qəbullara qayıt)
    await drawer.getByTestId(`drawer-fullpage-link-${refCode}`).click();
    await page.waitForURL(/\/clinician\/appointments\/.+/);
    await expect(page.getByTestId('patient-focus-dossier')).toBeVisible();
    await expect(page.getByTestId('patient-focus-dossier')).toContainText('E2E Clinician Patient');
    await page.getByTestId('back-to-appointments-link').click();
    await page.waitForURL(/\/clinician$/);

    // Tab 2: publish temporary article, verify live on /guides, then delete cleanly
    await page.getByRole('tab', { name: /Məzmun/i }).click();
    await page.getByRole('button', { name: /Yeni məqalə/i }).click();

    await page.locator('#article-title').fill(TEST_ARTICLE_TITLE);
    await page.locator('#article-slug').fill(TEST_ARTICLE_SLUG);
    await page
      .locator('#article-excerpt')
      .fill('E2E test üçün yaradılmış qısa klinik məqalə xülasəsi.');
    await page
      .locator('#article-body')
      .fill(
        '### Test Bölməsi\nBu məqalə avtomatlaşdırılmış yoxlama zamanı yaradılıb və silinəcək.'
      );

    const [createArticleRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/clinician/articles') && res.request().method() === 'POST'
      ),
      page.getByTestId('article-editor-form').locator('button[type="submit"]').click(),
    ]);
    expect(createArticleRes.status()).toBe(201);
    await expect(page.getByTestId(`clinician-article-${TEST_ARTICLE_SLUG}`)).toBeVisible();

    // Verify new article appears live on /guides immediately (cache invalidated)
    await page.goto('/guides', { waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText(TEST_ARTICLE_TITLE);

    // Return to /clinician and delete the temporary article cleanly
    await page.goto('/clinician', { waitUntil: 'load' });
    await page.getByRole('tab', { name: /Məzmun/i }).click();
    const articleRow = page.getByTestId(`clinician-article-${TEST_ARTICLE_SLUG}`);
    await expect(articleRow).toBeVisible();

    const [deleteRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/clinician/articles/') && res.request().method() === 'DELETE'
      ),
      articleRow.getByRole('button', { name: 'Sil' }).click(),
    ]);
    expect(deleteRes.status()).toBe(200);
    await expect(articleRow).toBeHidden();

    // Verify removed from live /guides as well
    await page.goto('/guides', { waitUntil: 'networkidle' });
    await expect(page.locator('main')).not.toContainText(TEST_ARTICLE_TITLE);

    // Also verify Tab 3 loads regional schedule manager cleanly
    await page.goto('/clinician', { waitUntil: 'load' });
    await page.getByRole('tab', { name: /Qəbul cədvəli/i }).click();
    await expect(page.locator('main')).toContainText('Lənkəran');

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
