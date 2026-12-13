import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('Video Reels Showcase, Editorial Photo Gallery & Clinician Media Manager', () => {
  test('Home page renders 21K+ Video Reels modal and Editorial Photo Gallery filter + lightbox', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    const res = await page.goto('/', { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(200);

    // 1. Video Reels Showcase
    const reelsSection = page.getByTestId('video-reels-showcase');
    await expect(reelsSection).toBeVisible();
    await expect(reelsSection).not.toContainText('21K+');
    await expect(reelsSection).toContainText('@dermatoloq_dr.parvizdadashov');

    const reelCards = reelsSection.getByTestId('video-reel-card');
    expect(await reelCards.count()).toBeGreaterThanOrEqual(4);

    // Open Video Preview Modal & close via Escape
    await reelCards.first().click();
    const reelModal = page.getByTestId('video-reel-modal');
    await expect(reelModal).toBeVisible();
    await expect(reelModal.getByTestId('watch-on-instagram-link')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(reelModal).toHaveCount(0);

    // 2. Editorial Photo Gallery filter + Lightbox
    const gallerySection = page.getByTestId('clinic-photo-gallery');
    await expect(gallerySection).toBeVisible();
    const allPhotos = gallerySection.getByTestId('clinic-gallery-photo');
    const totalCount = await allPhotos.count();
    expect(totalCount).toBeGreaterThanOrEqual(6);

    // Filter by Həkim
    await gallerySection.getByTestId('gallery-filter-doctor').click();
    const doctorCount = await allPhotos.count();
    expect(doctorCount).toBeGreaterThan(0);
    expect(doctorCount).toBeLessThan(totalCount);

    // Reset filter to Hamısı
    await gallerySection.getByTestId('gallery-filter-all').click();
    await expect(allPhotos).toHaveCount(totalCount);

    // Open Photo Lightbox, navigate next, and close with Escape
    await allPhotos.first().click();
    const lightbox = page.getByTestId('clinic-photo-lightbox');
    await expect(lightbox).toBeVisible();
    await expect(lightbox).toContainText(`1 / ${totalCount}`);

    await lightbox.getByTestId('lightbox-next-button').click();
    await expect(lightbox).toContainText(`2 / ${totalCount}`);

    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveCount(0);

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Doctor can upload a gallery photo in /clinician, see it live on /, and delete it cleanly', async ({
    page,
    request,
  }) => {
    const telemetry = await attachStrictTelemetry(page);
    const clinicianPassword = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';
    const uniqueTitle = `E2E Klinika Fotosu ${Date.now().toString(36)}`;

    // 1. Sign into clinician studio as doctor
    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.fill('#clinician-password', clinicianPassword);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/clinician');

    // 2. Navigate to Məzmun -> Media və videolar
    await page.getByRole('tab', { name: /Məzmun/i }).click();
    await page.getByRole('tab', { name: /Media və videolar/i }).click();
    await expect(page.getByTestId('media-manager-tab')).toBeVisible();

    // 3. Upload a new photo
    await page.getByTestId('add-clinic-photo-button').click();
    await page.fill('#media-title-input', uniqueTitle);
    await page.fill('#media-caption-input', 'Müayinə otağından avtomatik yoxlama fotosu');
    await page.getByTestId('media-file-input').setInputFiles({
      name: 'clinic-test-photo.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    });

    const createResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/clinician/media') && res.request().method() === 'POST'
    );
    await page.getByTestId('media-save-button').click();
    const createRes = await createResPromise;
    expect(createRes.status()).toBe(201);
    const createdJson = (await createRes.json()) as {
      ok: boolean;
      data?: { id: string; imageUrl: string | null };
    };
    expect(createdJson.ok).toBe(true);
    const createdId = createdJson.data!.id;
    const createdImageUrl = createdJson.data!.imageUrl!;
    expect(createdImageUrl).toMatch(/^\/api\/media\/gallery\/[0-9a-f-]{36}$/);

    // Verify public gallery media delivery route returns 200 + nosniff
    const imgRes = await request.get(createdImageUrl);
    expect(imgRes.status()).toBe(200);
    expect(imgRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(imgRes.headers()['cache-control']).toContain('max-age=3600');

    // 4. Verify uploaded photo appears live on Home page
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('clinic-photo-gallery')).toContainText(uniqueTitle);

    // 5. Return to /clinician and delete the test photo
    await page.goto('/clinician', { waitUntil: 'load' });
    await page.getByRole('tab', { name: /Məzmun/i }).click();
    await page.getByRole('tab', { name: /Media və videolar/i }).click();

    const deleteResPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/clinician/media/${createdId}`) &&
        res.request().method() === 'DELETE'
    );
    await page.getByTestId(`delete-media-${createdId}`).click();
    const deleteRes = await deleteResPromise;
    expect(deleteRes.status()).toBe(200);
    await expect(page.getByTestId(`clinician-media-card-${createdId}`)).toHaveCount(0);

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
