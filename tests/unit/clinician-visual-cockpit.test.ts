import { describe, expect, it } from 'vitest';
import {
  isPigmentedLesionBrief,
  resolveAbcdeMatrix,
  resolveIntakeEnumLabelAz,
  resolveLabMetrics,
  resolveMorphologyReadout,
  resolveSpecialtyLabelAz,
} from '@/lib/clinical/intake-labels';
import { ClinicalBriefSchema } from '@/modules/ai-assist';
import { getClinicianAnalytics } from '@/modules/clinician/analytics';
import type { DrizzleDb } from '@/lib/db/client';

describe('Clinician Visual Cockpit: AI Schema, Human Labels & Lab/ABCDE Parsers', () => {
  it('accepts structured visualFocusRegions, labMetrics, and abcdeMatrix while staying backward-compatible', () => {
    const richBrief = ClinicalBriefSchema.parse({
      clinicalSummary:
        'Pasiyentdə yanaq nahiyəsində genişlənən halqaşəkilli eritematoz ocaq müşahidə olunur; dermatoskopiya tövsiyə edilir.',
      visualFindings: 'Kənarları qabarıq eritematoz halqaşəkilli ocaq görünür.',
      abcdeAssessment: 'Sərhəd aktivliyi və son dəyişikliklər diqqət tələb edir.',
      imageQualityNote: 'Gündüz işığında kəskin kadr.',
      documentFindings: null,
      visualFocusRegions: [
        {
          x: 52,
          y: 48,
          radius: 16,
          label: 'Aktiv eritematoz halqa',
          severity: 'priority',
          photoIndex: 0,
        },
      ],
      labMetrics: [
        {
          name: 'Ferritin',
          value: 11.8,
          unit: 'ng/mL',
          refMin: 40,
          refMax: 150,
          refLabel: 'optimal 40–150 ng/mL',
          status: 'low',
        },
      ],
      abcdeMatrix: [
        { letter: 'A', title: 'Asimmetriya', status: 'watch', note: 'Qismən qeyri-simmetrikdir.' },
        { letter: 'B', title: 'Sərhəd', status: 'elevated', note: 'Periferik qabarıq sərhəd.' },
      ],
      differentialConsiderations: [
        {
          condition: 'Tinea faciei',
          rationale: 'Steroid sonrası genişlənən annulyar plak.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [],
      suggestedFollowUpQuestions: [
        'Ev heyvanları ilə təmas olubmu?',
        'Yerli steroid krem nə vaxt dayandırılıb?',
      ],
      mandatoryDisclaimer: 'Yalnız həkim üçün qərar dəstəyidir; tibbi diaqnoz deyil.',
    });

    expect(richBrief.visualFocusRegions).toHaveLength(1);
    expect(richBrief.labMetrics?.[0]?.status).toBe('low');
    expect(resolveAbcdeMatrix(richBrief)).toHaveLength(5);
  });

  it('maps raw specialty slugs and intake enum keys to proper Azerbaijani medical labels', () => {
    expect(resolveSpecialtyLabelAz('trixologiya')).toBe('Trixologiya');
    expect(resolveSpecialtyLabelAz('dermatology')).toBe('Dermatologiya');
    expect(resolveSpecialtyLabelAz('lazer-dermatologiyasi')).toBe('Lazer dermatologiyası');
    expect(resolveIntakeEnumLabelAz('hair_loss')).toBe('Saç tökülməsi');
    expect(resolveIntakeEnumLabelAz('mole_check')).toBe('Xal və dəri törəməsi yoxlaması');
    expect(resolveIntakeEnumLabelAz('acne')).toBe('Akne və səpgilər');
    expect(resolveIntakeEnumLabelAz('redness')).toBe('Üzdə qızartı və həssaslıq');
    expect(resolveIntakeEnumLabelAz('pigmentation')).toBe('Piqmentasiya və dəri ləkələri');
  });

  it('extracts structured lab biomarkers from prose documentFindings when labMetrics is absent', () => {
    const legacyLabBrief = ClinicalBriefSchema.parse({
      clinicalSummary:
        'Son 4 aydır proqressivləşən diffuz saç tökülməsi fonunda dəmir və Vitamin D defisiti qeyd olunur.',
      documentFindings:
        'Laborator PDF hesabatında 25-OH Vitamin D (14.2 ng/mL; norma ≥30 ng/mL) və Ferritin (11.8 ng/mL; optimal ≥40–50 ng/mL) aşağıdır, TSH (2.1 mIU/L) normaldır.',
      differentialConsiderations: [
        {
          condition: 'Telogen effluvium',
          rationale: 'Aşağı ferritin və Vitamin D səviyyəsi ilə uyğundur.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [],
      suggestedFollowUpQuestions: ['Son 6 ayda stress olubmu?', 'Menstrual tsikl müntəzəmdirmi?'],
      mandatoryDisclaimer: 'Yalnız həkim üçün qərar dəstəyidir; tibbi diaqnoz deyil.',
    });

    const metrics = resolveLabMetrics(legacyLabBrief);
    expect(metrics.map((m) => m.name)).toEqual(['25-OH Vitamin D', 'Ferritin', 'TSH']);
    expect(metrics[0]?.status).toBe('low');
    expect(metrics[1]?.status).toBe('low');
    expect(metrics[2]?.status).toBe('normal');
  });

  it('suppresses melanoma ABCDE tiles on non-mole acne briefs and provides a 3-item clinical morphology readout instead', () => {
    const acneBrief = ClinicalBriefSchema.parse({
      clinicalSummary:
        'Alın və yanaq nahiyəsində papulopustulyar akne elementləri və yüngül eritema izlənilir.',
      visualFindings: 'Yanaqda çoxsaylı iltihabi papula və komedonlar görünür.',
      abcdeAssessment: null,
      abcdeMatrix: null,
      visualFocusRegions: [
        {
          x: 42,
          y: 45,
          radius: 14,
          label: 'Sağ yanaq papulaları',
          severity: 'moderate',
          photoIndex: 0,
        },
      ],
      differentialConsiderations: [
        {
          condition: 'Akne vulgaris (papulopustulyar forma)',
          rationale: 'Komedon və iltihabi papulaların yanaq nahiyəsində toplanması.',
          likelihoodBand: 'primary_consideration',
        },
      ],
      redFlags: [],
      suggestedFollowUpQuestions: [
        'Əvvəllər yerli retinoid və ya antibiotik istifadə olunubmu?',
        'Dəri qulluq rejiminiz necədir?',
      ],
      mandatoryDisclaimer: 'Yalnız həkim üçün qərar dəstəyidir; tibbi diaqnoz deyil.',
    });

    const acneContext = {
      chiefComplaintCategory: 'acne',
      specialtySlug: 'dermatologiya',
      affectedAreas: ['face'],
      clinicalNotes: 'Yanaqda sızanaqlar',
    };

    expect(isPigmentedLesionBrief(acneBrief, acneContext)).toBe(false);
    expect(resolveAbcdeMatrix(acneBrief, acneContext)).toEqual([]);
    const readout = resolveMorphologyReadout(acneBrief, acneContext);
    expect(readout.map((item) => item.label)).toEqual([
      'Lokalizasiya',
      'Əsas elementlər',
      'İltihab / yayılma',
    ]);
  });

  it('normalizes and merges mixed regional waitlist city slugs into exactly 4 Azerbaijani cities', async () => {
    const responses = [
      [], // appointments
      [], // intakes
      [], // attachments
      [
        { city: 'gence', status: 'waiting' },
        { city: 'Gəncə', status: 'waiting' },
        { city: 'lenkeran', status: 'waiting' },
        { city: 'Lənkəran', status: 'notified' },
        { city: 'seki', status: 'waiting' },
      ], // regionalWaitlist
      [], // reviews
      [], // specialties
    ];

    let callIndex = 0;
    const mockDb = {
      select: () => ({
        from: () => {
          const rows = responses[callIndex++] ?? [];
          return Object.assign(Promise.resolve(rows), {
            where: () => Promise.resolve(rows),
          });
        },
      }),
    } as unknown as DrizzleDb;

    const analytics = await getClinicianAnalytics('all', mockDb, new Date('2026-12-14T10:00:00Z'));

    expect(analytics.waitlistByCity).toHaveLength(4);
    expect(analytics.waitlistByCity.map((c) => c.label)).toEqual([
      'Gəncə',
      'Lənkəran',
      'Şəki',
      'Salyan',
    ]);
    expect(analytics.waitlistByCity.find((c) => c.label === 'Gəncə')?.count).toBe(2);
    expect(analytics.waitlistByCity.find((c) => c.label === 'Lənkəran')?.count).toBe(2);
    expect(analytics.waitlistByCity.find((c) => c.label === 'Şəki')?.count).toBe(1);
    expect(analytics.waitlistByCity.find((c) => c.label === 'Salyan')?.count).toBe(0);
  });
});
