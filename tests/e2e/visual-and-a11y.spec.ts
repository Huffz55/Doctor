import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations } from './helpers';

const AUDIT_SHOTS_DIR = path.resolve(process.cwd(), 'playwright-audit');

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'laptop-1280', width: 1280, height: 720 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-320', width: 320, height: 568 },
] as const;

const ROUTES = [
  { slug: 'home', path: '/' },
  { slug: 'about', path: '/about' },
  { slug: 'guides', path: '/guides' },
  { slug: 'specialty-laser', path: '/specialties/lazer-dermatologiyasi' },
  { slug: 'contact', path: '/contact' },
  { slug: 'book', path: '/book' },
  { slug: 'intake', path: '/intake' },
] as const;

test.describe('Responsive Matrix, Swiss Clinical Visual Audit & Accessibility', () => {
  test.beforeAll(() => {
    fs.mkdirSync(AUDIT_SHOTS_DIR, { recursive: true });
  });

  test('Zero horizontal overflow across 1440px down to 320px, clean mobile sticky bar clearance, and anti-slop DOM checks', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const telemetry = await attachStrictTelemetry(page);

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ROUTES) {
        const res = await page.goto(route.path, { waitUntil: 'load' });
        expect(res?.status(), `${vp.name} ${route.path}`).toBe(200);
        await page.evaluate(() => document.fonts.ready);

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const allClassNames = Array.from(document.querySelectorAll('*'))
            .map((el) => (typeof el.className === 'string' ? el.className : ''))
            .join(' ');
          return {
            scrollWidth: doc.scrollWidth,
            innerWidth: window.innerWidth,
            hasForbiddenPaletteClasses:
              /\b(?:violet|purple|indigo|fuchsia|pink)-\d{2,3}\b|bg-gradient-to-/.test(
                allClassNames
              ),
          };
        });

        expect(
          metrics.scrollWidth,
          `Horizontal overflow on ${vp.name} ${route.path}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
        ).toBeLessThanOrEqual(metrics.innerWidth + 1);
        expect(metrics.hasForbiddenPaletteClasses, `Forbidden slop class on ${route.path}`).toBe(
          false
        );

        // Mobile Sticky Bar visibility & footer non-overlap clearance
        const stickyBar = page.getByTestId('mobile-sticky-bar');
        if (vp.width < 768) {
          await expect(stickyBar).toBeVisible();
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          const overlapCheck = await page.evaluate(() => {
            const bar = document.querySelector('[data-testid="mobile-sticky-bar"]');
            const footer = document.querySelector('footer');
            if (!bar || !footer) return { ok: true, detail: 'missing element' };
            const barRect = bar.getBoundingClientRect();
            const copyright = footer.lastElementChild?.lastElementChild;
            if (!copyright) return { ok: true, detail: 'no copyright' };
            const copyRect = copyright.getBoundingClientRect();
            return {
              ok: copyRect.bottom <= barRect.top + 4,
              detail: `copyBottom=${Math.round(copyRect.bottom)} barTop=${Math.round(barRect.top)}`,
            };
          });
          expect(
            overlapCheck.ok,
            `Mobile sticky bar overlaps footer on ${vp.name} ${route.path}: ${overlapCheck.detail}`
          ).toBe(true);
          await page.evaluate(() => window.scrollTo(0, 0));
        } else {
          await expect(stickyBar).toBeHidden();
        }

        // Capture visual audit screenshots at 1440px, 1280px, and 390px
        if (
          (vp.name === 'desktop-1440' || vp.name === 'laptop-1280' || vp.name === 'mobile-390') &&
          (route.slug === 'home' ||
            route.slug === 'book' ||
            route.slug === 'about' ||
            route.slug === 'guides' ||
            route.slug === 'specialty-laser')
        ) {
          if (route.slug === 'home' || route.slug === 'about' || route.slug === 'guides') {
            await page.waitForFunction(() => {
              const img = document.querySelector('main img') as HTMLImageElement | null;
              return !img || (img.complete && img.naturalWidth > 0);
            });
          }
          await page.screenshot({
            path: path.join(AUDIT_SHOTS_DIR, `${route.slug}-${vp.name}-fold.png`),
            fullPage: false,
          });
          if (route.slug === 'home' && vp.name !== 'laptop-1280') {
            await page.screenshot({
              path: path.join(AUDIT_SHOTS_DIR, `${route.slug}-${vp.name}-full.png`),
              fullPage: true,
            });
          }
        }
      }
    }

    // Keyboard accessibility: skip-to-content link works on Tab
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab');
    const activeHref = await page.evaluate(() => {
      const el = document.activeElement as HTMLAnchorElement | null;
      return el?.getAttribute('href') ?? '';
    });
    expect(activeHref).toBe('#main-content');

    // If before/after feature flag is active, capture /cases audit screenshot too
    if (process.env.PLAYWRIGHT_BEFORE_AFTER_ENABLED === 'true') {
      await page.goto('/cases', { waitUntil: 'networkidle' });
      await page.screenshot({
        path: path.join(AUDIT_SHOTS_DIR, 'cases-desktop-1440-fold.png'),
        fullPage: false,
      });
    }

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
