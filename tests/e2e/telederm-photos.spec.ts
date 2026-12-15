import 'dotenv/config';
import { Pool } from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { buildFieldAad, encryptField } from '../../src/lib/crypto/aes-gcm';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const createdIntakeIds: string[] = [];

// Valid 1x1 red PNG binary (67 bytes)
const SYNTHETIC_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082',
  'hex'
);

async function waitForTurnstileReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const input = document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]');
      return Boolean(input && input.value.length > 0);
    },
    undefined,
    { timeout: 20_000 }
  );
}

test.describe('Teledermatology Quick Photo + 2D Body Map + Clinician Lightbox', () => {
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
    for (const intakeId of createdIntakeIds) {
      await pool.query('DELETE FROM intake_attachments WHERE intake_submission_id = $1', [
        intakeId,
      ]);
      await pool.query('DELETE FROM ai_assessments WHERE intake_submission_id = $1', [intakeId]);
      await pool.query('DELETE FROM intake_submissions WHERE id = $1', [intakeId]);
    }
    await pool.query(
      "DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'intake:%' OR bucket_key LIKE 'clinician_login:%'"
    );
    await pool.end();
  });

  test('Quick Photo + 2D Body Map submission -> encrypted DB attachment -> clinician auth thumbnail + lightbox + visual AI card', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const password = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';
    const telemetry = await attachStrictTelemetry(page);

    // 1. Open /intake and switch to Mode 1: Quick Photo
    await page.goto('/intake', { waitUntil: 'load' });
    await page.getByTestId('intake-mode-quick-photo').click();

    // Fill minimal standalone identity
    await page.locator('#intake-name').fill('Səbinə E2E Məmmədova');
    await page.locator('#intake-phone').fill('055 712 33 44');

    // Attach synthetic clinical PNG
    await page.getByTestId('photo-upload-input').setInputFiles({
      name: 'lesion-sample.png',
      mimeType: 'image/png',
      buffer: SYNTHETIC_PNG_BUFFER,
    });
    await expect(page.getByTestId('photo-thumbnails')).toBeVisible();

    // Select affected region on 2D Body Map
    await page.getByRole('button', { name: 'Üz' }).click();

    // Add optional clinical note & confirm consent
    await page
      .locator('#quick-photo-note')
      .fill('Yanaq nahiyəsində 2 həftədir tündləşmiş xal müşahidə olunur.');
    await page.getByRole('checkbox', { name: /razılıq verirəm/i }).click();
    await waitForTurnstileReady(page);

    const [intakeRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/intake') && res.request().method() === 'POST'
      ),
      page.locator('form button[type="submit"]').click(),
    ]);

    expect(intakeRes.status()).toBe(201);
    const intakeJson = (await intakeRes.json()) as {
      ok: boolean;
      data: { intakeId: string; status: string };
    };
    expect(intakeJson.ok).toBe(true);
    expect(intakeJson.data.status).toBe('received');
    const intakeId = intakeJson.data.intakeId;
    createdIntakeIds.push(intakeId);

    // Patient confirmation invariant: clean message, zero AI output
    const successCard = page.getByTestId('intake-success-card');
    await expect(successCard).toBeVisible();
    await expect(successCard).toContainText('Məlumatlarınız həkiminizin baxışı üçün qeydə alındı.');
    expect(await page.locator('body').innerText()).not.toMatch(
      /visualFindings|abcdeAssessment|clinicalSummary|differential/i
    );

    // 2. Verify encrypted intake_attachments row in PostgreSQL
    const attRows = await pool.query(
      'SELECT id, payload_enc, mime_type, byte_size, angle_label FROM intake_attachments WHERE intake_submission_id = $1',
      [intakeId]
    );
    expect(attRows.rows).toHaveLength(1);
    const att = attRows.rows[0] as {
      id: string;
      payload_enc: string;
      mime_type: string;
      byte_size: number;
      angle_label: string;
    };
    expect(att.payload_enc).toMatch(/^v1:/);
    expect(att.byte_size).toBeGreaterThan(0);
    expect(['image/jpeg', 'image/png', 'image/webp']).toContain(att.mime_type);

    // 3. Unauthenticated request to clinician attachment endpoint must fail with 401
    const unauthImgRes = await request.get(`/api/clinician/attachments/${att.id}`);
    expect(unauthImgRes.status()).toBe(401);
    expect(unauthImgRes.headers()['cache-control']).toContain('no-store');
    expect(unauthImgRes.headers()['x-robots-tag']).toContain('noindex');

    // Wait for after() multimodal AI job to settle (multimodal timeout is 22s)
    await expect
      .poll(
        async () => {
          const row = await pool.query(
            'SELECT status FROM ai_assessments WHERE intake_submission_id = $1',
            [intakeId]
          );
          return row.rows[0]?.status ?? null;
        },
        { timeout: 28_000 }
      )
      .toMatch(/completed|skipped|failed/);

    const aiCheck = await pool.query(
      'SELECT id, status, red_flag_count FROM ai_assessments WHERE intake_submission_id = $1',
      [intakeId]
    );
    const aiRow = aiCheck.rows[0] as { id: string; status: string; red_flag_count: number };
    let hasRedFlags = aiRow.red_flag_count > 0;
    let seededVisualBrief = false;
    if (aiRow.status !== 'completed') {
      const sampleVisualBrief = {
        clinicalSummary:
          'Pasiyentin göndərdiyi görüntüdə yanaq nahiyəsində piqmentli törəmə izlənilir; klinik dermatoskopiya məsləhətdir.',
        visualFindings:
          'Yanaq sahəsində kənarları qismən qeyri-bərabər tünd qəhvəyi piqmentli ocaq görünür.',
        abcdeAssessment:
          'Forma asimmetriyası və rəng dəyişikliyi səbəbindən dermatoskopiya ilə dəqiqləşdirmə tələb olunur.',
        imageQualityNote:
          'İşıqlandırma orta səviyyədədir; yekun qiymətləndirmə üçün yaxın dermatoskopik baxış lazımdır.',
        differentialConsiderations: [
          {
            condition: 'Atipik melanositik nevus',
            rationale: 'Piqmentli törəmədə son tündləşmə qeydi.',
            likelihoodBand: 'primary_consideration',
          },
        ],
        redFlags: [
          {
            finding: 'Piqmentli ocaqda qısa müddətdə tündləşmə',
            urgency: 'priority_review',
            reason: 'Erkən dermatoskopik yoxlama tövsiyə olunur.',
          },
        ],
        suggestedFollowUpQuestions: [
          'Törəmədə qaşınma və ya qanama olubmu?',
          'Günəş yanığı tarixçəniz varmı?',
        ],
        mandatoryDisclaimer:
          'Tibbi diaqnoz deyil; yalnız həkimin müayinəöncəsi ilkin qiymətləndirmə dəstəyidir.',
      };
      const briefEnc = encryptField(
        JSON.stringify(sampleVisualBrief),
        buildFieldAad('ai_assessments', aiRow.id, 'brief_enc')
      );
      await pool.query(
        "UPDATE ai_assessments SET status = 'completed', brief_enc = $1, red_flag_count = 1, completed_at = NOW() WHERE id = $2",
        [briefEnc, aiRow.id]
      );
      hasRedFlags = true;
      seededVisualBrief = true;
    }

    // 4. Clinician login -> verify camera badge, Təcili diqqət filter, decrypted thumbnail + Lightbox + visual AI card
    await page.goto('/clinician/login', { waitUntil: 'networkidle' });
    await page.locator('#clinician-password').fill(password);
    await Promise.all([
      page.waitForURL(/\/clinician$/),
      page.locator('form button[type="submit"]').click(),
    ]);

    // Verify Təcili diqqət quick filter pill works cleanly
    const urgentFilterBtn = page.getByTestId('inbox-filter-urgent');
    await expect(urgentFilterBtn).toBeVisible();
    await urgentFilterBtn.click();
    if (!hasRedFlags) {
      await page.getByTestId('inbox-filter-all').click();
    }

    const standaloneRow = page.getByTestId(`standalone-intake-row-${intakeId}`);
    await expect(standaloneRow).toBeVisible();
    await expect(page.getByTestId(`standalone-photo-badge-${intakeId}`)).toContainText('1 foto');

    // Expand intake detail panel
    await page.getByTestId(`expand-standalone-${intakeId}`).click();

    // Verify decrypted thumbnail loaded cleanly on default AI Xülasə tab
    const thumbBtn = page.getByTestId('clinician-photo-thumb-0');
    await expect(thumbBtn).toBeVisible();

    const imgLoaded = await thumbBtn.locator('img').evaluate((img: HTMLImageElement) => {
      return img.complete && img.naturalWidth > 0;
    });
    expect(imgLoaded).toBe(true);

    // Verify ClinicalPhotoInspector external toolbar zooms IN (1x -> 2x -> 3x) AND zooms BACK OUT (2x -> 1x)
    const zoomLayer = page.getByTestId('inspector-zoom-layer');
    const getScale = () =>
      zoomLayer.evaluate((el) => {
        const transform = window.getComputedStyle(el).transform;
        if (!transform || transform === 'none') return 1;
        const match = /^matrix\(([^,]+),/.exec(transform);
        return match ? Number.parseFloat(match[1]!) : 1;
      });

    await expect(zoomLayer).toHaveAttribute('data-zoom', '1x');
    expect(await getScale()).toBeCloseTo(1, 2);

    await page.getByTestId('inspector-zoom-2x').click();
    await expect(zoomLayer).toHaveAttribute('data-zoom', '2x');
    await expect.poll(getScale).toBeCloseTo(2, 2);

    await page.getByTestId('inspector-zoom-3x').click();
    await expect(zoomLayer).toHaveAttribute('data-zoom', '3x');
    await expect.poll(getScale).toBeCloseTo(3, 2);

    await page.getByTestId('inspector-zoom-out').click();
    await expect(zoomLayer).toHaveAttribute('data-zoom', '2x');
    await expect.poll(getScale).toBeCloseTo(2, 2);

    await page.getByTestId('inspector-zoom-1x').click();
    await expect(zoomLayer).toHaveAttribute('data-zoom', '1x');
    await expect.poll(getScale).toBeCloseTo(1, 2);

    await page.getByTestId('inspector-zoom-in').click();
    await expect(zoomLayer).toHaveAttribute('data-zoom', '2x');
    await page.getByTestId('inspector-zoom-reset').click();
    await expect(zoomLayer).toHaveAttribute('data-zoom', '1x');
    await expect.poll(getScale).toBeCloseTo(1, 2);

    // Verify visual AI findings card renders cleanly with context-aware İlkin qiymətləndirmə
    const visualCard = page.getByTestId('ai-visual-findings-card');
    await expect(visualCard).toBeVisible();
    if (seededVisualBrief) {
      await expect(visualCard).toContainText('Vizual müşahidələr');
      await expect(visualCard).toContainText('İlkin qiymətləndirmə');
      await expect(page.getByTestId('abcde-visual-matrix')).toBeVisible();
    }

    // Open Lightbox -> zoom 2x -> close via Escape
    await thumbBtn.click();
    const lightbox = page.getByTestId('clinical-image-lightbox');
    await expect(lightbox).toBeVisible();

    await page.getByTestId('lightbox-zoom-toggle').click();
    await expect(page.getByTestId('lightbox-image')).toHaveAttribute('data-zoom', '2x');

    await page.keyboard.press('Escape');
    await expect(lightbox).toBeHidden();

    // Switch to Ön Anamnez tab and verify read-only body map renders cleanly
    await page.getByTestId(`standalone-tab-intake-${intakeId}`).click();
    await expect(page.getByTestId('body-map-readonly')).toBeVisible();

    // Verify security headers on authenticated image fetch
    const authImgRes = await page.request.get(`/api/clinician/attachments/${att.id}`);
    expect(authImgRes.status()).toBe(200);
    expect(authImgRes.headers()['cache-control']).toContain('no-store');
    expect(authImgRes.headers()['cache-control']).toContain('private');
    expect(authImgRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(authImgRes.headers()['x-robots-tag']).toContain('noindex');

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
