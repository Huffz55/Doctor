import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { getRetentionDeadline, getSiteConfig, isSectionEnabled } from '@/modules/site-config';
import { isSupportedLocale, resolveLocalized, resolveLocalizedArray } from '@/lib/i18n/localize';
import proxy from '@/proxy';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

describe('site-config deep module', () => {
  it('exposes validated pilot defaults for Dr. Pərviz Dadaşov with safe production flags', () => {
    const config = getSiteConfig({
      ENABLE_BEFORE_AFTER: 'false',
      ENABLE_ONLINE_CONSULTATION: 'false',
      ENABLE_AI_ASSIST: 'true',
    });

    expect(config.domain).toBe('dermatoloqparviz.az');
    expect(config.doctor.experienceYears).toBe(15);
    expect(config.primaryClinic.postalCode).toBe('AZ1118');
    expect(config.primaryClinic.email).toBe('info@dermatoloqparviz.az');
    expect(config.primaryClinic.phoneDisplay).toBe('(077) 712 22 71');
    expect(config.locales.defaultLocale).toBe('az');
    expect(config.locales.doctorWorkingLocale).toBe('az');
    expect(config.retention.defaultDays).toBe(180);
    expect(config.features.enableBeforeAfter).toBe(false);
    expect(config.features.enableOnlineConsultation).toBe(false);
    expect(config.features.enableDevices).toBe(true);
    expect(config.features.enableReviews).toBe(true);
    expect(config.features.enableCertificates).toBe(true);
    expect(config.features.enableRegionalSchedule).toBe(true);
    expect(config.features.enableAiAssist).toBe(true);
    expect(config.socials.facebook).toBe('https://www.facebook.com/perviz.dadashov.7');
    expect(config.socials.instagram).toBe(
      'https://www.instagram.com/dermatoloq_dr.parvizdadashov/'
    );
    expect(config.socials.tiktok).toBe('https://www.tiktok.com/@dermatokosmetoloq.parviz');
    expect(config.socials.youtube).toBe('https://www.youtube.com/watch?v=L-Z_wV9YK3U');
    expect(config.socials.whatsapp).toContain('994777122271');
  });

  it('supports env overrides for Plug-and-Play flags during development/testing', () => {
    const config = getSiteConfig({
      ENABLE_BEFORE_AFTER: 'true',
      ENABLE_ONLINE_CONSULTATION: 'true',
      ENABLE_AI_ASSIST: 'false',
    });

    expect(config.features.enableBeforeAfter).toBe(true);
    expect(config.features.enableOnlineConsultation).toBe(true);
    expect(config.features.enableAiAssist).toBe(false);
  });

  it('gates plug-and-play sections strictly on both flag === true AND itemCount > 0', () => {
    const config = getSiteConfig({ ENABLE_BEFORE_AFTER: 'false' });

    expect(isSectionEnabled('enableDevices', 3, config)).toBe(true);
    expect(isSectionEnabled('enableDevices', 0, config)).toBe(false);
    expect(isSectionEnabled('enableBeforeAfter', 2, config)).toBe(false);
  });

  it('computes retention deadline using configured defaultDays (180 days)', () => {
    const base = new Date('2026-12-01T10:00:00.000Z');
    const deadline = getRetentionDeadline(base);
    const diffDays = Math.round((deadline.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBe(180);
  });
});

describe('Localized JSONB resolver & UI message catalogs', () => {
  it('resolves requested locale and falls back deterministically to Azerbaijani (az)', () => {
    const field = { az: 'Dermatologiya', ru: 'Дерматология', en: '   ' };
    expect(resolveLocalized(field, 'az')).toBe('Dermatologiya');
    expect(resolveLocalized(field, 'ru')).toBe('Дерматология');
    expect(resolveLocalized(field, 'en')).toBe('Dermatologiya');
    expect(resolveLocalized(null, 'ru')).toBe('');

    const arr = { az: ['Bir', 'İki'], ru: [] };
    expect(resolveLocalizedArray(arr, 'ru')).toEqual(['Bir', 'İki']);
    expect(isSupportedLocale('az')).toBe(true);
    expect(isSupportedLocale('fr')).toBe(false);
  });

  it('keeps identical key structures across az.json, ru.json, en.json with zero legacy typos in az.json', () => {
    const root = path.resolve(import.meta.dirname, '..', '..');
    const azRaw = readFileSync(path.join(root, 'messages', 'az.json'), 'utf8');
    const ruRaw = readFileSync(path.join(root, 'messages', 'ru.json'), 'utf8');
    const enRaw = readFileSync(path.join(root, 'messages', 'en.json'), 'utf8');

    const azKeys = collectLeafKeys(JSON.parse(azRaw) as Record<string, unknown>);
    const ruKeys = collectLeafKeys(JSON.parse(ruRaw) as Record<string, unknown>);
    const enKeys = collectLeafKeys(JSON.parse(enRaw) as Record<string, unknown>);

    expect(azKeys.length).toBeGreaterThan(60);
    expect(ruKeys).toEqual(azKeys);
    expect(enKeys).toEqual(azKeys);

    // Guardrail: forbid legacy spelling errors & Turkish-isms in Azerbaijani UI catalog
    expect(azRaw).not.toMatch(/ƏTARFLI|dermatalogiyası|Kosmetalogiya|Tıbbi|Görseli/);
  });
});

describe('Next.js 16 proxy (next-intl + per-request CSP nonce)', () => {
  it('attaches per-request CSP nonce header and x-nonce on page responses', () => {
    const req = new NextRequest('http://localhost:3000/ru/about');
    const res = proxy(req);

    const csp = res.headers.get('Content-Security-Policy');
    const nonce = res.headers.get('x-nonce');

    expect(nonce).toBeTruthy();
    expect(csp).toContain(`'nonce-${nonce}'`);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('https://challenges.cloudflare.com');
  });
});
