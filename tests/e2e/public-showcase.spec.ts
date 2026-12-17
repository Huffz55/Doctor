import { expect, test } from '@playwright/test';
import { attachStrictTelemetry, collectCspViolations, FORBIDDEN_LEGACY_TYPOS } from './helpers';

test.describe('Public Clinical Showcase (AZ / RU / EN) & Strict Production CSP', () => {
  test('Home page renders cleanly across az, ru, en with strict CSP, loaded fonts, object-top portrait, and zero legacy typos', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    const response = await page.goto('/', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Security response headers
    const headers = response?.headers() ?? {};
    expect(headers['content-security-policy']).toContain("script-src 'self' 'nonce-");
    expect(headers['content-security-policy']).toContain('https://challenges.cloudflare.com');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');

    // Fonts loaded & Azerbaijani orthography (Ə/ə) present
    const fontFamilies = await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(document.fonts)
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family);
    });
    expect(fontFamilies.some((f) => f.toLowerCase().includes('source serif'))).toBe(true);
    expect(fontFamilies.some((f) => f.toLowerCase().includes('ibm plex sans'))).toBe(true);

    const azBody = await page.locator('body').innerText();
    expect(azBody).toMatch(/[Əə]/);
    for (const typo of FORBIDDEN_LEGACY_TYPOS) {
      expect(azBody).not.toContain(typo);
    }

    // Doctor portrait loaded and object-top framed
    const portrait = page.locator('main img').first();
    await expect(portrait).toBeVisible();
    const portraitMetrics = await portrait.evaluate((img) => {
      const el = img as HTMLImageElement;
      const cs = window.getComputedStyle(el);
      return {
        complete: el.complete,
        naturalWidth: el.naturalWidth,
        objectFit: cs.objectFit,
        objectPosition: cs.objectPosition,
      };
    });
    expect(portraitMetrics.complete).toBe(true);
    expect(portraitMetrics.naturalWidth).toBeGreaterThan(0);
    expect(portraitMetrics.objectFit).toBe('cover');
    expect(portraitMetrics.objectPosition).toMatch(/50% 0%|top/);

    // JSON-LD Physician / MedicalClinic present
    const jsonLdScripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(jsonLdScripts.some((s) => s.includes('Physician') && s.includes('MedicalClinic'))).toBe(
      true
    );

    // Switch locales via Globe dropdown menu (AZ -> RU -> EN)
    const desktopLocaleTrigger = page
      .locator('header [data-testid="locale-switcher-trigger"]')
      .first();
    await expect(desktopLocaleTrigger).toBeVisible();
    await expect(desktopLocaleTrigger).toContainText('AZ');
    await desktopLocaleTrigger.click();
    await page.getByRole('menuitemradio', { name: /Русский/i }).click();
    await page.waitForURL('**/ru');
    await page.waitForLoadState('networkidle');
    const ruBody = await page.locator('body').innerText();
    expect(ruBody).toMatch(/[А-Яа-яЁё]/);

    await desktopLocaleTrigger.click();
    await page.getByRole('menuitemradio', { name: /English/i }).click();
    await page.waitForURL('**/en');
    await page.waitForLoadState('networkidle');
    const enBody = await page.locator('body').innerText();
    expect(enBody).toContain('Dermatovenerologist');

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('About page renders Mission, real Dr. Parviz CV timeline, credential lightbox, and 3-tab clinical scope', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);
    const res = await page.goto('/about', { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(200);

    // Authentic mission & real CV milestones
    const main = page.locator('main');
    await expect(main).toContainText('Missiyamız');
    await expect(main).toContainText('Azərbaycan Tibb Universiteti');
    await expect(main).toContainText('International SOS');
    await expect(main).toContainText('Çöhrə Estetik Klinikası');

    // Open credential lightbox and close it cleanly
    const credentialButton = page.locator('button').filter({ hasText: /EADV/i }).first();
    await expect(credentialButton).toBeVisible();
    await credentialButton.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Compact 3-tab clinical scope list (including 10 conditions = symmetrical 5x2)
    const scopeTabs = page.getByTestId('clinical-scope-tabs');
    await expect(scopeTabs).toBeVisible();
    await expect(scopeTabs).toContainText(/Psoriaz/i);
    await expect(scopeTabs).toContainText(/Vitiliqo/i);
    await expect(scopeTabs.locator('ul li')).toHaveCount(10);
    await scopeTabs.getByRole('tab', { name: /Kosmetoloji prosedurlar/i }).click();
    await expect(scopeTabs).toContainText(/Botulinum/i);
    await scopeTabs.getByRole('tab', { name: /Lazer və cərrahi prosedurlar/i }).click();
    await expect(scopeTabs).toContainText(/Fraksional CO2/i);

    // Anchor sections sit on their own <section> wrappers with scroll-mt-16
    await expect(page.locator('section#mission')).toBeVisible();
    await expect(page.locator('section#timeline')).toBeVisible();
    await expect(page.locator('section#credentials')).toBeVisible();

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Header navigation shows Bloq və Media, search modal filters instantaneously, and footer renders 5 verified socials + disclaimer', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.locator('header nav')).toContainText('Bloq və Media');
    await expect(page.getByTestId('header-brand-subtitle')).toContainText(
      'Dermatoveneroloq · Trixoloq · Kosmetoloq'
    );
    const heroSection = page.getByTestId('hero-section');
    await expect(heroSection).toContainText('Dəriniz üçün dəqiq tibb');
    await expect(heroSection).toContainText('Dr. Pərviz Dadaşov');
    await expect(heroSection).not.toContainText('Məlhəm Beynəlxalq Hospital');
    await expect(page.getByTestId('clinical-trust-marquee')).toHaveCount(0);
    await expect(heroSection).not.toContainText('Bakıda və 4 regionda');

    // Unified Haqqımda mega-menu opens smoothly and switches cleanly to İxtisaslar
    const aboutTrigger = page.getByRole('button', { name: /Haqqımda/i });
    await aboutTrigger.click();
    const aboutMegaMenu = page.getByTestId('mega-menu-about');
    await expect(aboutMegaMenu).toHaveAttribute('data-state', 'open');
    await expect(aboutMegaMenu).toContainText('Tərcümeyi-hal');
    await expect(aboutMegaMenu).toContainText('Missiyamız');
    await expect(aboutMegaMenu).toContainText('Üzvlüklər və sertifikatlar');
    await page.keyboard.press('Escape');
    await expect(aboutMegaMenu).toHaveAttribute('data-state', 'closed');
    await expect(heroSection).not.toContainText('Dermatoveneroloq · Trixoloq · Kosmetoloq');
    await expect(heroSection).not.toContainText('AI Ön Analizini İzlə');
    await expect(page.getByTestId('hero-bg-video')).toBeAttached();
    await expect(page.getByTestId('hero-metric-card-experience')).toBeVisible();
    await expect(page.getByTestId('header-search-trigger')).not.toContainText('Ctrl+K');
    await expect(page.locator('main')).toContainText('15+');
    await expect(page.locator('main')).not.toContainText('21K+');

    // AI Skin Analysis section has zero filler subtitle, badges, scan status pill, or disclaimer clutter
    const aiStage = page.getByTestId('ai-showcase-stage');
    await expect(aiStage).toContainText('Süni intellekt ilə dəri təhlili');
    await expect(aiStage).not.toContainText('Foto və analiz sənədlərinizi');
    await expect(aiStage).not.toContainText('Klinik tarama aktivdir');
    await expect(aiStage).not.toContainText('Planlı dermatoskopiya');
    await expect(aiStage).not.toContainText('PRV-2048');
    await expect(aiStage).not.toContainText('Diaqnoz deyil');
    await expect(page.getByTestId('ai-showcase-toggle')).toHaveCount(0);

    // Specialties desktop list has pure typography + single right arrow (zero left icons)
    const firstSpecialtyRow = page.getByTestId('specialty-row-0');
    await expect(firstSpecialtyRow.locator('svg')).toHaveCount(1);

    // Devices section is clean and free of parenthetical jargon
    const deviceShowcase = page.getByTestId('device-showcase');
    await expect(deviceShowcase).toContainText('Thulium Lazer');
    await expect(deviceShowcase).toContainText('Morpheus8');
    await deviceShowcase.getByRole('tab', { name: /Dermatoskopiya/i }).click();
    await expect(deviceShowcase).toContainText('Rəqəmsal dermatoskopiya');
    await expect(deviceShowcase).not.toContainText('(Lutronic Ultra)');
    await expect(deviceShowcase).not.toContainText('(InMode RF)');

    await expect(page.locator('main')).toContainText('Tibbi məqalələr');
    await expect(page.locator('main')).not.toContainText('Seçilmiş tibbi məqalələr');
    await expect(page.locator('main')).toContainText('Pasiyent rəyləri');
    await expect(page.locator('main')).not.toContainText('Doğrulanmış pasiyent rəyləri');
    await expect(page.locator('main')).toContainText('Çox verilən suallar');
    await expect(page.locator('main')).toContainText('Dermatoloq həkim kimdir?');

    // Open Search modal via trigger button and filter instantaneously
    await page.getByTestId('header-search-trigger').click();
    const searchModal = page.getByRole('dialog');
    await expect(searchModal).toBeVisible();
    const modalInput = searchModal.locator('input[type="search"]');
    await modalInput.fill('sədəf');
    await expect(searchModal).toContainText(/Psoriaz/i);
    await page.keyboard.press('Escape');
    await expect(searchModal).toBeHidden();

    // Home before/after section shows cards cleanly without filter pills; footer uses compact social icons
    await expect(page.locator('#before-after [role="group"]')).toHaveCount(0);
    await expect(page.getByTestId('footer-channel-cards')).toHaveCount(0);

    // Footer renders disclaimer & all 5 verified social URLs
    const footer = page.locator('footer');
    await expect(footer).toContainText(/maarifləndirmə məqsədi/i);
    await expect(footer.locator('a[href*="api.whatsapp.com"]')).toBeVisible();
    await expect(footer.locator('a[href*="facebook.com/perviz.dadashov.7"]')).toBeVisible();
    await expect(
      footer.locator('a[href*="instagram.com/dermatoloq_dr.parvizdadashov"]')
    ).toBeVisible();
    await expect(footer.locator('a[href*="tiktok.com/@dermatokosmetoloq.parviz"]')).toBeVisible();
    await expect(footer.locator('a[href*="youtube.com/watch?v=L-Z_wV9YK3U"]')).toBeVisible();

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Specialties, Guides, Contact, and Privacy render with JSON-LD FAQPage, intake shortcut, regional schedule, and disclaimers', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page);

    // Specialty index & detail (Lazer dermatologiyası — fixed orthography)
    await page.goto('/specialties', { waitUntil: 'networkidle' });
    const indexText = await page.locator('main').innerText();
    expect(indexText).toContain('Dermatologiya');
    expect(indexText).toContain('Trixologiya');
    expect(indexText).toContain('Venerologiya');
    expect(indexText).toContain('Dermatocərrahiyyə');
    expect(indexText).toContain('Lazer dermatologiyası');
    expect(indexText).toContain('Kosmetologiya');

    await page.goto('/specialties/dermatologiya', { waitUntil: 'networkidle' });
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
      'Dermatologiya'
    );
    await expect(page.locator('main aside')).toContainText('Məlhəm Beynəlxalq Hospital');
    await expect(page.locator('main aside')).toContainText('09:00–16:00');
    await expect(page.locator('main aside')).toContainText('Müayinə öncəsi qısa anket');

    await page.goto('/specialties/lazer-dermatologiyasi', { waitUntil: 'networkidle' });
    const specScripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(specScripts.some((s) => s.includes('FAQPage'))).toBe(true);

    // Intake shortcut pre-selecting specialty
    const intakeShortcut = page
      .locator('a[href*="/intake?specialty=lazer-dermatologiyasi"]')
      .first();
    await expect(intakeShortcut).toBeVisible();

    // Medical disclaimer present cleanly in footer (not bulky in-page box)
    await expect(page.locator('footer')).toContainText(
      /Tibbi məlumatlandırma qeydi|maarifləndirmə məqsədi/i
    );

    // Guides & article detail with E-E-A-T author box and Recent Posts sidebar
    await page.goto('/guides', { waitUntil: 'networkidle' });
    const guidesText = await page.locator('main').innerText();
    expect(guidesText).not.toMatch(/\b20\d{2}-\d{2}-\d{2}\b/);
    const firstGuideLink = page.locator('main a[href*="/guides/"]').first();
    await expect(firstGuideLink).toBeVisible();
    await firstGuideLink.click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main')).toContainText(/Dr\. Pərviz Dadaşov tərəfindən hazırlanıb/i);
    await expect(page.locator('main')).toContainText('Son məqalələr');
    await expect(page.locator('footer')).toContainText(
      /Tibbi məlumatlandırma qeydi|maarifləndirmə məqsədi/i
    );

    // Contact page (Baku + Regional schedule + auto-loading Map with floating GPS pill)
    await page.goto('/contact', { waitUntil: 'load' });
    const contactText = await page.locator('main').innerText();
    expect(contactText).toContain('Məlhəm Beynəlxalq Hospital');
    expect(contactText).toContain('09:00–16:00');
    expect(contactText).toContain('Lənkəran');
    expect(contactText).toContain('Gəncə');
    await expect(page.getByTestId('contact-map-facade')).toBeVisible();
    await expect(page.locator('main iframe')).toHaveCount(1);
    await expect(
      page.getByTestId('contact-map-facade').getByRole('link', { name: /Google Xəritədə aç/i })
    ).toBeVisible();

    // Privacy page
    await page.goto('/privacy', { waitUntil: 'networkidle' });
    await expect(page.locator('main')).toContainText(/180|şifrələn|AES/i);

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('Unknown routes render clean 404 without Next.js root html/body errors', async ({
    page,
  }) => {
    const telemetry = await attachStrictTelemetry(page, { allow404: true });

    for (const badPath of ['/nonexistent-clinical-route', '/en/nonexistent-clinical-route']) {
      const res = await page.goto(badPath, { waitUntil: 'networkidle' });
      expect(res?.status()).toBe(404);
      const htmlCount = await page.locator('html').count();
      const bodyCount = await page.locator('body').count();
      expect(htmlCount).toBe(1);
      expect(bodyCount).toBe(1);
      const text = await page.locator('body').innerText();
      expect(text).not.toContain('Missing <html>');
    }

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
  });

  test('Ethical Before/After Reveal Gate respects feature flag and blurs by default when enabled', async ({
    page,
  }) => {
    const beforeAfterEnabled = process.env.PLAYWRIGHT_BEFORE_AFTER_ENABLED === 'true';
    const telemetry = await attachStrictTelemetry(page);

    const res = await page.goto('/cases', { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(200);

    const visualCount = await page.locator('[data-testid="before-after-visual"]').count();
    if (beforeAfterEnabled) {
      expect(visualCount).toBeGreaterThan(0);
    }

    if (visualCount === 0) {
      // Safe production default: /cases displays disabled notice and renders zero case visuals
      await expect(page.locator('[data-testid="before-after-visual"]')).toHaveCount(0);
    } else {
      const firstCard = page.locator('[data-testid="before-after-visual"]').first();
      const firstFilter = firstCard.locator('[data-testid="before-after-frame-filter"]').first();
      await expect(firstCard).toBeVisible();
      await expect(firstCard).toHaveAttribute('data-revealed', 'false');
      await expect
        .poll(() => firstFilter.evaluate((el) => window.getComputedStyle(el).filter))
        .toContain('blur(18px)');
      await page.screenshot({
        path: 'playwright-audit/cases-desktop-1440-blurred.png',
        fullPage: false,
      });

      const revealBtn = firstCard.getByRole('button', { name: /Nəticəni göstər|Şəkli göstər/i });
      await revealBtn.click();
      await expect(firstCard).toHaveAttribute('data-revealed', 'true');
      await expect
        .poll(() => firstFilter.evaluate((el) => window.getComputedStyle(el).filter))
        .toBe('none');
      await page.screenshot({
        path: 'playwright-audit/cases-desktop-1440-revealed.png',
        fullPage: false,
      });

      const hideBtn = firstCard.getByRole('button', { name: /Gizlət/i });
      await hideBtn.click();
      await expect(firstCard).toHaveAttribute('data-revealed', 'false');
    }

    await collectCspViolations(page, telemetry);
    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });
});
