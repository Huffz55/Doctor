import { describe, expect, it } from 'vitest';
import { getDb } from '@/lib/db/client';
import { seedPilotClinic } from '@/lib/db/seed';
import { getSiteConfig } from '@/modules/site-config';
import {
  getAboutProfileData,
  getArticleBySlug,
  getBeforeAfterGallery,
  getGuidesAndMedia,
  getHomeShowcaseData,
  getSpecialtyBySlug,
  listActiveSpecialties,
} from '@/modules/clinical-cms';
import {
  buildArticleJsonLd,
  buildPhysicianClinicJsonLd,
  buildSpecialtyJsonLd,
  serializeJsonLd,
} from '@/lib/seo/json-ld';
import robots from '@/app/robots';

describe('clinical-cms deep module', () => {
  it('loads Home showcase with 6 specialties, active plug-and-play sections, and safe default beforeAfter=false', async () => {
    const db = getDb();
    await seedPilotClinic(db);

    const safeConfig = getSiteConfig({ ENABLE_BEFORE_AFTER: 'false' });
    const home = await getHomeShowcaseData('az', { db, config: safeConfig });

    expect(home.specialties).toHaveLength(6);
    expect(home.specialties.map((s) => s.title)).toContain('Lazer dermatologiyası');
    expect(home.specialties.map((s) => s.title)).toContain('Kosmetologiya');
    expect(home.devices.enabled).toBe(true);
    expect(home.devices.items.length).toBeGreaterThanOrEqual(3);
    expect(home.reviews.enabled).toBe(true);
    expect(home.reviews.items.length).toBeGreaterThanOrEqual(3);
    expect(home.beforeAfter.enabled).toBe(false);
    expect(home.beforeAfter.items).toHaveLength(0);
    expect(home.schedule.enabled).toBe(true);
    expect(home.schedule.upcomingRegionalVisits.length).toBeGreaterThan(0);
    expect(home.featuredArticles.length).toBeGreaterThanOrEqual(3);
    expect(home.faqs.length).toBeGreaterThanOrEqual(4);
    expect(home.medicalDisclaimer).toContain('maarifləndirmə');
  });

  it('reveals consented before/after cases ONLY when enableBeforeAfter flag is true', async () => {
    const db = getDb();
    const disabledGallery = await getBeforeAfterGallery('az', {
      db,
      config: getSiteConfig({ ENABLE_BEFORE_AFTER: 'false' }),
    });
    expect(disabledGallery.enabled).toBe(false);
    expect(disabledGallery.cases).toHaveLength(0);

    const enabledGallery = await getBeforeAfterGallery('az', {
      db,
      config: getSiteConfig({ ENABLE_BEFORE_AFTER: 'true' }),
    });
    expect(enabledGallery.enabled).toBe(true);
    expect(enabledGallery.cases.length).toBeGreaterThanOrEqual(2);
    for (const c of enabledGallery.cases) {
      expect(c.patientConsentDocumented).toBe(true);
    }
  });

  it('resolves Russian and English specialty details with related conditions, FAQs, and intake shortcut', async () => {
    const db = getDb();
    const ruDetail = await getSpecialtyBySlug('lazer-dermatologiyasi', 'ru', { db });
    expect(ruDetail).not.toBeNull();
    expect(ruDetail!.title).toBe('Лазерная дерматология');
    expect(ruDetail!.intakeSchemaSlug).toBe('dermatology-v1');
    expect(ruDetail!.faqs.length).toBeGreaterThanOrEqual(1);
    expect(ruDetail!.relatedItems.length).toBeGreaterThanOrEqual(1);

    const missing = await getSpecialtyBySlug('does-not-exist', 'en', { db });
    expect(missing).toBeNull();
  });

  it('returns About profile timeline, credentials, and searchable conditions/procedures directory', async () => {
    const db = getDb();
    const about = await getAboutProfileData('en', { db });

    expect(about.milestones.length).toBeGreaterThanOrEqual(4);
    expect(about.credentials.enabled).toBe(true);
    expect(about.credentials.items.length).toBeGreaterThanOrEqual(4);
    expect(about.directory.length).toBeGreaterThanOrEqual(15);
    expect(about.directory.some((item) => item.kind === 'condition')).toBe(true);
    expect(about.directory.some((item) => item.kind === 'procedure')).toBe(true);
  });

  it('returns Guides, Media appearances, and individual article detail with medical disclaimer', async () => {
    const db = getDb();
    const guides = await getGuidesAndMedia('az', { db });
    expect(guides.articles.length).toBeGreaterThanOrEqual(3);
    expect(guides.mediaAppearances.length).toBeGreaterThanOrEqual(3);

    const firstSlug = guides.articles[0]!.slug;
    const article = await getArticleBySlug(firstSlug, 'en', { db });
    expect(article).not.toBeNull();
    expect(article!.bodyMarkdown.length).toBeGreaterThan(20);
    expect(article!.medicalDisclaimer.length).toBeGreaterThan(20);
  });
});

describe('SEO JSON-LD builders and robots.txt', () => {
  it('builds valid Physician/MedicalClinic, Specialty FAQPage, and Article JSON-LD with XSS-safe serialization', async () => {
    const db = getDb();
    const specs = await listActiveSpecialties('az', { db });
    const graph = buildPhysicianClinicJsonLd('az', specs);
    expect(graph['@context']).toBe('https://schema.org');
    expect(Array.isArray(graph['@graph'])).toBe(true);

    const detail = await getSpecialtyBySlug('dermatologiya', 'az', { db });
    const specLd = buildSpecialtyJsonLd(detail!, 'az');
    expect(JSON.stringify(specLd)).toContain('FAQPage');

    const guides = await getGuidesAndMedia('az', { db });
    const art = await getArticleBySlug(guides.articles[0]!.slug, 'az', { db });
    const artLd = buildArticleJsonLd(art!, 'az');
    expect(JSON.stringify(artLd)).toContain('"Article"');

    // Verify safe script-closing escape
    const serialized = serializeJsonLd({ danger: '</script><script>alert(1)</script>' });
    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('\\u003c/script\\u003e');
  });

  it('disallows /api/ in robots.ts', () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    expect(rules[0]?.disallow).toContain('/api/');
  });
});
