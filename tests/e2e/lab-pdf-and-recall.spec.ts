import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { buildFieldAad, encryptField } from '../../src/lib/crypto/aes-gcm';
import { computePhoneHmac } from '../../src/lib/crypto/blind-index';
import { getBakuTomorrowIsoDate } from '../../src/lib/scheduling/clinic-dates';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const createdIntakeIds: string[] = [];
const createdAppointmentIds: string[] = [];

const SYNTHETIC_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\n%%EOF\n',
  'utf8'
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

test.describe('Encrypted Lab PDF Upload + Attendance Confirmation + Follow-Up Recall', () => {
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
    for (const apptId of createdAppointmentIds) {
      await pool.query('DELETE FROM appointment_requests WHERE id = $1', [apptId]);
    }
    await pool.query(
      "DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'intake:%' OR bucket_key LIKE 'appointment_%' OR bucket_key LIKE 'clinician_login:%'"
    );
    await pool.end();
  });

  test('PDF upload in intake -> /status attendance confirmation -> /clinician tomorrow filter, recall scheduling, and sandboxed PDF download', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const password = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';
    const telemetry = await attachStrictTelemetry(page);

    // -----------------------------------------------------------------------
    // 1. Seed a synthetic tomorrow appointment (Asia/Baku) for /status + /clinician checks
    // -----------------------------------------------------------------------
    const locRes = await pool.query(
      'SELECT id FROM practice_locations WHERE is_active = true ORDER BY sort_order ASC LIMIT 1'
    );
    const locationId = locRes.rows[0]?.id as string;
    expect(locationId).toBeTruthy();

    const apptId = randomUUID();
    const refCode = `PRV-E2E${Math.floor(1000 + Math.random() * 9000)}`;
    const phone = '+994557774321';
    const phoneLast4 = '4321';
    const tomorrowIso = getBakuTomorrowIsoDate();
    const phoneHmac = computePhoneHmac(phone);

    const nameEnc = encryptField(
      'Rəşad E2E Əliyev',
      buildFieldAad('appointment_requests', apptId, 'patient_name_enc')
    );
    const phoneEnc = encryptField(
      phone,
      buildFieldAad('appointment_requests', apptId, 'patient_phone_enc')
    );

    await pool.query(
      `INSERT INTO appointment_requests (
        id, reference_code, consultation_type, location_id, preferred_date,
        preferred_time_window, patient_name_enc, patient_phone_enc, patient_phone_hmac,
        phone_hash, patient_locale, status, retention_expires_at
      ) VALUES ($1, $2, 'in_clinic', $3, $4, 'morning', $5, $6, $7, $7, 'az', 'confirmed', NOW() + INTERVAL '90 days')`,
      [apptId, refCode, locationId, tomorrowIso, nameEnc, phoneEnc, phoneHmac]
    );
    createdAppointmentIds.push(apptId);

    // -----------------------------------------------------------------------
    // 2. Upload synthetic %PDF-1.4 lab report via /az/intake
    // -----------------------------------------------------------------------
    await page.goto('/az/intake', { waitUntil: 'load' });
    await page.getByTestId('intake-mode-quick-photo').click();

    await page.locator('#intake-name').fill('Rəşad E2E Əliyev');
    await page.locator('#intake-phone').fill('055 777 43 21');

    await page.getByTestId('photo-upload-input').setInputFiles({
      name: 'qan-analizi.pdf',
      mimeType: 'application/pdf',
      buffer: SYNTHETIC_PDF_BUFFER,
    });
    await expect(page.getByTestId('pdf-attachment-card-0')).toBeVisible();
    await expect(page.getByTestId('pdf-attachment-card-0')).toContainText('qan-analizi.pdf');

    await page.locator('#quick-photo-note').fill('Son qan analizi PDF hesabatını əlavə etdim.');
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
    const intakeId = intakeJson.data.intakeId;
    createdIntakeIds.push(intakeId);

    await expect(page.getByTestId('intake-success-card')).toBeVisible();

    // Verify encrypted PDF attachment stored in PostgreSQL
    const attRows = await pool.query(
      'SELECT id, payload_enc, mime_type, byte_size, angle_label FROM intake_attachments WHERE intake_submission_id = $1',
      [intakeId]
    );
    expect(attRows.rows).toHaveLength(1);
    const pdfAtt = attRows.rows[0] as {
      id: string;
      payload_enc: string;
      mime_type: string;
      byte_size: number;
      angle_label: string;
    };
    expect(pdfAtt.payload_enc).toMatch(/^v1:/);
    expect(pdfAtt.mime_type).toBe('application/pdf');
    expect(pdfAtt.angle_label).toBe('document');

    // Unauthenticated PDF fetch must be blocked (401)
    const unauthPdfRes = await request.get(`/api/clinician/attachments/${pdfAtt.id}`);
    expect(unauthPdfRes.status()).toBe(401);

    // Ensure AI brief with documentFindings is present for UI verification
    await expect
      .poll(
        async () => {
          const row = await pool.query(
            'SELECT status FROM ai_assessments WHERE intake_submission_id = $1',
            [intakeId]
          );
          return row.rows[0]?.status ?? null;
        },
        { timeout: 25_000 }
      )
      .toMatch(/completed|skipped|failed/);

    const aiCheck = await pool.query(
      'SELECT id, status FROM ai_assessments WHERE intake_submission_id = $1',
      [intakeId]
    );
    const aiRow = aiCheck.rows[0] as { id: string; status: string };
    if (aiRow.status !== 'completed') {
      const sampleBrief = {
        clinicalSummary:
          'Pasiyentin əlavə etdiyi laboratoriya hesabatı əsasında vitamin D və ferritin səviyyələri qiymətləndirilməlidir.',
        visualFindings: null,
        abcdeAssessment: null,
        imageQualityNote: null,
        documentFindings:
          'Ferritin göstəricisi aşağıdır, vitamin D çatışmazlığı qeyd olunur; əlavə klinik baxış tövsiyə edilir.',
        differentialConsiderations: [
          {
            condition: 'Defisit mənşəli saç tökülməsi',
            rationale: 'Aşağı ferritin fonunda telogen faza dəyişikliyi.',
            likelihoodBand: 'primary_consideration',
          },
        ],
        redFlags: [],
        suggestedFollowUpQuestions: [
          'Son aylarda qidalanma dəyişikliyi olubmu?',
          'Dəmir preparatı qəbul etmisinizmi?',
        ],
        mandatoryDisclaimer:
          'Tibbi diaqnoz deyil; yalnız həkimin müayinəöncəsi ilkin qiymətləndirmə dəstəyidir.',
      };
      const briefEnc = encryptField(
        JSON.stringify(sampleBrief),
        buildFieldAad('ai_assessments', aiRow.id, 'brief_enc')
      );
      await pool.query(
        "UPDATE ai_assessments SET status = 'completed', brief_enc = $1, completed_at = NOW() WHERE id = $2",
        [briefEnc, aiRow.id]
      );
    }

    // -----------------------------------------------------------------------
    // 3. Confirm attendance on /az/status ("Qəbula gələcəyəm" -> "İştirak təsdiqləndi")
    // -----------------------------------------------------------------------
    await page.goto(`/az/status?ref=${encodeURIComponent(refCode)}`, { waitUntil: 'load' });
    await page.locator('#status-phone-last4').fill(phoneLast4);
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByTestId('status-result-card')).toBeVisible();
    const confirmBtn = page.getByTestId('confirm-attendance-button');
    await expect(confirmBtn).toBeVisible();
    await expect(confirmBtn).toContainText('Qəbula gələcəyəm');

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/appointments/confirm-attendance') &&
          res.request().method() === 'POST'
      ),
      confirmBtn.click(),
    ]);

    await expect(page.getByTestId('attendance-confirmed-badge')).toBeVisible();
    await expect(page.getByTestId('attendance-confirmed-badge')).toContainText(
      'İştirak təsdiqləndi'
    );

    // -----------------------------------------------------------------------
    // 4. Verify in /clinician: attendance badge, tomorrow filter, recall scheduling, PDF download
    // -----------------------------------------------------------------------
    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.locator('#clinician-password').fill(password);
    await Promise.all([
      page.waitForURL(/\/clinician$/),
      page.locator('form button[type="submit"]').click(),
    ]);

    // Switch to Siyahı and filter by Sabah via unified filter popover
    await page.getByTestId('appointments-view-list').click();
    await page.getByTestId('inbox-filter-trigger').click();
    await page.getByTestId('inbox-filter-tomorrow').click();
    const apptRow = page.getByTestId(`appointment-row-${refCode}`);
    await expect(apptRow).toBeVisible();

    // Open full-screen patient dossier to verify attendance badge, WhatsApp tomorrow reminder, and recall scheduling
    await page.getByTestId(`appointment-row-trigger-${refCode}`).click();
    const drawer = page.getByTestId(`patient-dossier-${refCode}`);
    await expect(drawer).toBeVisible();
    await expect(page.getByTestId(`attendance-confirmed-badge-${refCode}`)).toContainText(
      'İştirak təsdiqləndi'
    );

    const reminderHref = await page
      .getByTestId(`whatsapp-tomorrow-reminder-${refCode}`)
      .getAttribute('href');
    expect(reminderHref).toContain('api.whatsapp.com/send');
    expect(decodeURIComponent(reminderHref ?? '')).toContain(`/az/status?ref=${refCode}`);

    // Schedule Nəzarət çağırışı (1 ay sonra) inside the drawer's Qeyd və nəzarət tab
    await page.getByTestId(`dossier-tab-notes-${refCode}`).click();
    await expect(page.getByTestId(`recall-panel-${refCode}`)).toBeVisible();
    await page.getByTestId(`recall-preset-1m-${refCode}`).click();
    await page
      .getByTestId(`recall-reason-select-${refCode}`)
      .selectOption('Analiz nəticələrinin baxışı');

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/clinician/appointments/${apptId}`) &&
          res.request().method() === 'PATCH'
      ),
      page.getByTestId(`recall-save-${refCode}`).click(),
    ]);

    await expect(page.getByTestId(`recall-panel-${refCode}`)).toContainText(
      'Nəzarət çağırışı yadda saxlanıldı.'
    );
    await page.getByTestId('patient-drawer-close').click();

    // Switch to Nəzarət filter via unified filter popover and verify appointment is listed
    await page.getByTestId('inbox-filter-trigger').click();
    await page.getByTestId('inbox-filter-recall').click();
    await expect(page.getByTestId(`appointment-row-${refCode}`)).toBeVisible();

    // Switch back to All via unified filter popover and verify standalone PDF intake + download card + sandbox headers
    await page.getByTestId('inbox-filter-trigger').click();
    await page.getByTestId('inbox-filter-all').click();
    const standaloneRow = page.getByTestId(`standalone-intake-row-${intakeId}`);
    await expect(standaloneRow).toBeVisible();
    await expect(page.getByTestId(`standalone-pdf-badge-${intakeId}`)).toContainText('1 PDF');

    await page.getByTestId(`expand-standalone-${intakeId}`).click();
    await expect(page.getByTestId('clinician-documents-section')).toBeVisible();
    await expect(page.getByTestId('clinician-pdf-download-0')).toBeVisible();
    await expect(page.getByTestId('ai-document-findings-card')).toBeVisible();

    // Verify authenticated PDF download security headers
    const authPdfRes = await page.request.get(`/api/clinician/attachments/${pdfAtt.id}`);
    expect(authPdfRes.status()).toBe(200);
    expect(authPdfRes.headers()['content-type']).toBe('application/pdf');
    expect(authPdfRes.headers()['content-security-policy']).toBe('sandbox');
    expect(authPdfRes.headers()['content-disposition']).toBe(
      'attachment; filename="pasiyent-senedi.pdf"'
    );
    expect(authPdfRes.headers()['cache-control']).toBe('no-store, private');
    expect(authPdfRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(authPdfRes.headers()['x-robots-tag']).toContain('noindex');

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
