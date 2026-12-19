import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { expect, test } from '@playwright/test';
import { buildFieldAad, encryptField } from '../../src/lib/crypto/aes-gcm';
import { computePhoneHmac } from '../../src/lib/crypto/blind-index';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const DOCTOR_PASSWORD = process.env.CLINICIAN_ADMIN_PASSWORD || 'ClinicDemo2026!';
const COORD_PASSWORD = process.env.COORDINATOR_PASSWORD || 'ClinicCoord2026!';

const createdAppointmentIds: string[] = [];

test.describe('Doctor vs. Coordinator roles, returning patient timeline, notes, and clinical tools', () => {
  let pool: Pool;
  const refA = `E2E-RET-${Date.now().toString().slice(-5)}A`;
  const refB = `E2E-RET-${Date.now().toString().slice(-5)}B`;
  let apptAId: string;

  test.beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required for E2E verification');
    }
    pool = new Pool({ connectionString: databaseUrl });

    // Clear login rate limits before E2E auth tests
    await pool.query("DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'clinician_login:%'");

    // Seed 2 appointments with the same phoneHash to test returning patient timeline & notes
    const locRes = await pool.query(
      "SELECT id FROM practice_locations WHERE kind = 'primary_clinic' LIMIT 1"
    );
    const locationId = locRes.rows[0]?.id as string;
    const specRes = await pool.query(
      "SELECT id FROM specialties WHERE slug = 'dermatologiya' LIMIT 1"
    );
    const specialtyId = (specRes.rows[0]?.id as string) ?? null;

    const sharedPhone = '+994559876543';
    const phoneHash = computePhoneHmac(sharedPhone);
    const retention = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

    for (const [ref, dateStr] of [
      [refA, '2026-12-18'],
      [refB, '2026-12-22'],
    ] as const) {
      const id = randomUUID();
      if (ref === refA) apptAId = id;
      createdAppointmentIds.push(id);
      const nameEnc = encryptField(
        'Leyla Qasımova',
        buildFieldAad('appointment_requests', id, 'patient_name_enc')
      );
      const phoneEnc = encryptField(
        sharedPhone,
        buildFieldAad('appointment_requests', id, 'patient_phone_enc')
      );
      await pool.query(
        `INSERT INTO appointment_requests (
          id, reference_code, consultation_type, location_id, specialty_id,
          preferred_date, preferred_time_window, patient_name_enc, patient_phone_enc,
          patient_phone_hmac, phone_hash, patient_locale, status, retention_expires_at
        ) VALUES ($1, $2, 'in_clinic', $3, $4, $5, 'morning', $6, $7, $8, $8, 'az', 'pending', $9)`,
        [id, ref, locationId, specialtyId, dateStr, nameEnc, phoneEnc, phoneHash, retention]
      );
    }
  });

  test.afterAll(async () => {
    if (!pool) return;
    for (const id of createdAppointmentIds) {
      await pool.query('DELETE FROM appointment_requests WHERE id = $1', [id]);
    }
    await pool.query("DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'clinician_login:%'");
    await pool.end();
  });

  test('Coordinator login hides medical/CMS/settings tabs and gets 403 on protected endpoints', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.fill('#clinician-password', COORD_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/clinician', { timeout: 10000 });

    await expect(page.getByTestId('studio-role-badge')).toHaveText('Koordinator paneli');

    // Coordinator sees only Qəbullar and Qəbul cədvəli tabs in the left sidebar
    const tabList = page.getByTestId('studio-sidebar-nav');
    await expect(tabList).toContainText('Qəbullar');
    await expect(tabList).toContainText('Qəbul cədvəli');
    await expect(tabList).not.toContainText('Məzmun');
    await expect(tabList).not.toContainText('Klinika ayarları');

    // Medical filters (even inside unified filter popover) and private notes are hidden
    await page.getByTestId('inbox-filter-trigger').click();
    await expect(page.getByTestId('inbox-filter-menu')).toBeVisible();
    await expect(page.getByTestId('inbox-filter-urgent')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId(`clinician-note-panel-${refA}`)).toHaveCount(0);

    // Coordinator API gets stripped appointment payload (no intake/clinicianNote)
    const apptApi = await page.context().request.get('/api/clinician/appointments');
    expect(apptApi.status()).toBe(200);
    const apptJson = (await apptApi.json()) as {
      ok: boolean;
      data: {
        role: string;
        appointments: Array<Record<string, unknown>>;
        standaloneIntakes?: unknown;
      };
    };
    expect(apptJson.data.role).toBe('coordinator');
    expect(apptJson.data.standaloneIntakes).toBeUndefined();
    const rowA = apptJson.data.appointments.find((a) => a.referenceCode === refA);
    expect(rowA).toBeDefined();
    expect(rowA?.intake).toBeUndefined();
    expect(rowA?.clinicianNote).toBeUndefined();

    // Protected doctor-only endpoints return 403
    for (const path of [
      '/api/clinician/settings',
      '/api/clinician/articles',
      '/api/clinician/reviews',
      '/api/clinician/faqs',
      '/api/clinician/cases',
      '/api/clinician/attachments/00000000-0000-0000-0000-000000000000',
    ]) {
      const res = await page.context().request.get(path);
      expect(res.status(), `Expected 403 for coordinator GET ${path}`).toBe(403);
    }

    const origin = new URL(page.url()).origin;
    const retryRes = await page
      .context()
      .request.post('/api/clinician/intakes/00000000-0000-0000-0000-000000000000/retry-ai', {
        headers: { origin },
      });
    expect(retryRes.status()).toBe(403);

    const noteWriteRes = await page
      .context()
      .request.patch(`/api/clinician/appointments/${apptAId}`, {
        headers: { origin, 'content-type': 'application/json' },
        data: { clinicianNote: 'Koordinator bunu yaza bilməməlidir' },
      });
    expect(noteWriteRes.status()).toBe(403);

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Doctor login sees returning patient badge, visit history timeline, and persists encrypted clinician note', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    await page.goto('/clinician/login', { waitUntil: 'load' });
    await page.fill('#clinician-password', DOCTOR_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/clinician', { timeout: 10000 });

    await expect(page.getByTestId('studio-role-badge')).toHaveCount(0);

    // Default view is Təqvim; switch to Siyahı and open patient slide-over drawer
    await expect(page.getByTestId('appointments-calendar-view')).toBeVisible();
    await page.getByTestId('appointments-view-list').click();
    await page.getByTestId(`appointment-row-trigger-${refA}`).click();

    await expect(page.getByTestId(`returning-patient-badge-${refA}`)).toBeVisible();
    const timeline = page.getByTestId(`visit-history-${refA}`);
    await expect(timeline).toBeVisible();
    await expect(timeline).toContainText(refA);
    await expect(timeline).toContainText(refB);

    const noteText = 'Klinik müşahidə: nəzarət 3 həftə sonra.';
    await page.getByTestId(`clinician-note-input-${refA}`).fill(noteText);
    await page.getByTestId(`clinician-note-save-${refA}`).click();
    await expect(page.getByTestId(`clinician-note-panel-${refA}`)).toContainText(
      'Həkim qeydi yadda saxlanıldı.'
    );

    // Reload and verify encrypted note persisted cleanly
    await page.reload({ waitUntil: 'load' });
    await page.getByTestId('appointments-view-list').click();
    await page.getByTestId(`appointment-row-trigger-${refA}`).click();
    await expect(page.getByTestId(`clinician-note-input-${refA}`)).toHaveValue(noteText);

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Public /tools interactive flows and specialty Procedure Overview Pills work cleanly', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    // 1. Verify /tools page Fitzpatrick 6-step quiz
    await page.goto('/tools', { waitUntil: 'load' });
    await expect(page.getByTestId('fitzpatrick-panel')).toBeVisible();

    for (let i = 0; i < 6; i++) {
      await page.getByTestId('fitz-option-2').click();
      await page.getByTestId('fitz-next-btn').click();
    }

    const fitzResult = page.getByTestId('fitzpatrick-result');
    await expect(fitzResult).toBeVisible();
    await expect(fitzResult).toContainText('Fitspatrik Fototip III');
    await expect(fitzResult).toContainText('SPF 50+');
    await expect(page.getByTestId('fitz-book-cta')).toHaveAttribute(
      'href',
      /\/book\?specialty=lazer-dermatologiyasi/
    );

    // 2. Switch to ABCDE mole self-check checklist
    await page.getByTestId('tool-tab-abcde').click();
    await expect(page.getByTestId('abcde-panel')).toBeVisible();
    await expect(page.getByTestId('abcde-calm-card')).toBeVisible();

    await page.getByTestId('abcde-item-asymmetry').click();
    await page.getByTestId('abcde-item-evolving').click();

    const recCard = page.getByTestId('abcde-recommendation-card');
    await expect(recCard).toBeVisible();
    await expect(page.getByTestId('abcde-book-cta')).toHaveAttribute(
      'href',
      /\/book\?specialty=dermatologiya/
    );

    // 3. Verify 4 Procedure Overview Pills on specialty detail page
    await page.goto('/specialties/lazer-dermatologiyasi', { waitUntil: 'load' });
    const pills = page.getByTestId('procedure-overview-pills');
    await expect(pills).toBeVisible();
    await expect(pills).toContainText('Prosedur müddəti');
    await expect(pills).toContainText('Anesteziya');
    await expect(pills).toContainText('Seans sayı');
    await expect(pills).toContainText('Bərpa müddəti');

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
