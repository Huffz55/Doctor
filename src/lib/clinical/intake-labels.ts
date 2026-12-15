import type { AbcdeCriterion, ClinicalBrief, LabMetric } from '@/modules/ai-assist';

const SPECIALTY_LABELS_AZ: Record<string, string> = {
  dermatologiya: 'Dermatologiya',
  dermatology: 'Dermatologiya',
  trixologiya: 'Trixologiya',
  trichology: 'Trixologiya',
  venerologiya: 'Venerologiya',
  venereology: 'Venerologiya',
  dermatocerrahiyye: 'Dermatocərrahiyyə',
  dermatosurgery: 'Dermatocərrahiyyə',
  'lazer-dermatologiyasi': 'Lazer dermatologiyası',
  laser: 'Lazer dermatologiyası',
  laser_dermatology: 'Lazer dermatologiyası',
  kosmetologiya: 'Kosmetologiya',
  cosmetology: 'Kosmetologiya',
  general: 'Ümumi dermatologiya',
};

const INTAKE_ENUM_LABELS_AZ: Record<string, string> = {
  // Chief complaints (current + legacy aliases)
  hair_loss: 'Saç tökülməsi',
  hair_scalp: 'Saç tökülməsi və baş dərisi problemi',
  acne: 'Akne və səpgilər',
  acne_spots: 'Sızanaq və akne izləri',
  mole_check: 'Xal və dəri törəməsi yoxlaması',
  mole_lesion: 'Xal, papilloma və ya dəri törəməsi',
  redness: 'Üzdə qızartı və həssaslıq',
  rosacea: 'Rozasea və damar qızartısı',
  rash_itching: 'Səpgi, qızartı və ya qaşınma',
  pigmentation: 'Piqmentasiya və dəri ləkələri',
  nail_fungal: 'Dırnaq dəyişikliyi və göbələk şübhəsi',
  laser_aesthetic: 'Lazer və tibbi kosmetoloji prosedur',
  confidential_sti: 'Məxfi veneroloji yoxlama',
  eczema_dermatitis: 'Ekzema və dermatit',
  psoriasis: 'Psoriaz və qabıqlanma',
  // Age bands
  under_18: '18 yaşdan aşağı',
  '18_29': '18–29 yaş',
  '30_44': '30–44 yaş',
  '45_59': '45–59 yaş',
  '60_plus': '60+ yaş',
  // Sex
  female: 'Qadın',
  male: 'Kişi',
  prefer_not_to_say: 'Bildirilməyib',
  // Duration
  under_1_week: '1 həftədən az',
  '1_4_weeks': '1–4 həftə',
  '1_6_months': '1–6 ay',
  over_6_months: '6 aydan çox (xroniki)',
  // Progression
  improving: 'Yaxşılaşır',
  stable: 'Sabitdir',
  worsening: 'Pisləşir / Yayılır',
  recurring_flares: 'Vaxtaşırı kəskinləşir',
  // Warning signs
  rapid_mole_change: 'Xalın rəng və ya formasının sürətli dəyişməsi',
  bleeding_lesion: 'Sağalmayan və ya qanayan törəmə',
  fever_or_chills: 'Hərarət və ya ümumi halsızlıq',
  spreading_swelling: 'Sürətlə yayılan şişkinlik və ya istilik',
  // Comorbidities
  pregnancy_or_breastfeeding: 'Hamiləlik və ya laktasiya',
  diabetes: 'Şəkərli diabet',
  autoimmune: 'Autoimmun xəstəlik',
  blood_thinners: 'Qan durulaşdırıcı istifadəsi',
  keloid_history: 'Keloid çapıq meyli',
  none: 'Qeyd edilməyib',
  not_specified: 'Qeyd edilməyib',
  unspecified: 'Qeyd edilməyib',
};

export function resolveSpecialtyLabelAz(rawSlug: string | null | undefined): string {
  if (!rawSlug) return 'Dermatologiya';
  const normalized = rawSlug.trim().toLowerCase();
  if (SPECIALTY_LABELS_AZ[normalized]) {
    return SPECIALTY_LABELS_AZ[normalized]!;
  }
  const spaced = rawSlug.trim().replace(/[-_]+/g, ' ');
  return spaced.length > 0 ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : 'Dermatologiya';
}

export function resolveIntakeEnumLabelAz(
  rawValue: string,
  schemaOptionLabels?: Map<string, string>
): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return '—';

  const fromSchema = schemaOptionLabels?.get(trimmed);
  if (fromSchema) return fromSchema;

  const lower = trimmed.toLowerCase();
  if (INTAKE_ENUM_LABELS_AZ[lower]) {
    return INTAKE_ENUM_LABELS_AZ[lower]!;
  }

  if (SPECIALTY_LABELS_AZ[lower]) {
    return SPECIALTY_LABELS_AZ[lower]!;
  }

  // Prevent raw snake_case or slug tokens from leaking into clinician UI
  if (/^[a-z0-9]+(?:[_-][a-z0-9]+)+$/.test(trimmed)) {
    const words = trimmed.replace(/[_-]+/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  return trimmed;
}

interface BiomarkerParserRule {
  name: string;
  regex: RegExp;
  defaultUnit: string;
  refMin: number;
  refMax: number;
  refLabel: string;
}

const BIOMARKER_RULES: readonly BiomarkerParserRule[] = [
  {
    name: '25-OH Vitamin D',
    regex: /(?:25-?OH\s*)?Vitamin\s*D\s*(?:3)?\s*[:(]?\s*(\d+(?:[.,]\d+)?)\s*(ng\/mL|nmol\/L)?/i,
    defaultUnit: 'ng/mL',
    refMin: 30,
    refMax: 80,
    refLabel: 'norma ≥30 ng/mL',
  },
  {
    name: 'Ferritin',
    regex: /Ferritin\s*[:(]?\s*(\d+(?:[.,]\d+)?)\s*(ng\/mL|µg\/L|ug\/L)?/i,
    defaultUnit: 'ng/mL',
    refMin: 40,
    refMax: 150,
    refLabel: 'optimal ≥40–50 ng/mL',
  },
  {
    name: 'TSH',
    regex: /\bTSH\b\s*[:(]?\s*(\d+(?:[.,]\d+)?)\s*(mIU\/L|µIU\/mL|uIU\/mL)?/i,
    defaultUnit: 'mIU/L',
    refMin: 0.4,
    refMax: 4.0,
    refLabel: 'norma 0.4–4.0 mIU/L',
  },
  {
    name: 'Vitamin B12',
    regex: /(?:Vitamin\s*)?B12\s*[:(]?\s*(\d+(?:[.,]\d+)?)\s*(pg\/mL|pmol\/L)?/i,
    defaultUnit: 'pg/mL',
    refMin: 300,
    refMax: 900,
    refLabel: 'norma 300–900 pg/mL',
  },
  {
    name: 'Hemoqlobin (Hb)',
    regex: /(?:Hemoqlobin|Hemoglobin|\bHb\b)\s*[:(]?\s*(\d+(?:[.,]\d+)?)\s*(g\/dL|g\/L)?/i,
    defaultUnit: 'g/dL',
    refMin: 12.0,
    refMax: 15.5,
    refLabel: 'norma 12.0–15.5 g/dL',
  },
  {
    name: 'Sink (Zn)',
    regex: /(?:Sink|\bZinc\b|\bZn\b)\s*[:(]?\s*(\d+(?:[.,]\d+)?)\s*(µg\/dL|ug\/dL|µmol\/L)?/i,
    defaultUnit: 'µg/dL',
    refMin: 70,
    refMax: 120,
    refLabel: 'norma 70–120 µg/dL',
  },
];

/**
 * Resolves structured lab biomarkers from `brief.labMetrics` when available,
 * or cleanly parses known clinical markers from `brief.documentFindings` prose.
 */
export function resolveLabMetrics(brief: ClinicalBrief): LabMetric[] {
  if (Array.isArray(brief.labMetrics) && brief.labMetrics.length > 0) {
    return brief.labMetrics;
  }
  const text = brief.documentFindings;
  if (!text) return [];

  const parsed: LabMetric[] = [];
  for (const rule of BIOMARKER_RULES) {
    const match = text.match(rule.regex);
    if (!match?.[1]) continue;
    const numeric = Number(match[1].replace(',', '.'));
    if (!Number.isFinite(numeric)) continue;

    const status: LabMetric['status'] =
      numeric < rule.refMin ? 'low' : numeric > rule.refMax ? 'high' : 'normal';

    parsed.push({
      name: rule.name,
      value: numeric,
      unit: match[2]?.trim() || rule.defaultUnit,
      refMin: rule.refMin,
      refMax: rule.refMax,
      refLabel: rule.refLabel,
      status,
    });
  }

  return parsed;
}

const DEFAULT_ABCDE_TITLES: Record<AbcdeCriterion['letter'], string> = {
  A: 'Asimmetriya',
  B: 'Sərhəd',
  C: 'Rəng',
  D: 'Diametr',
  E: 'Təkamül',
};

const PIGMENTED_LESION_RE =
  /\b(?:xal|xallar|nevus|melanom|melanosit|mole|lentigo|keratoz|bazalioma|piqmentli törəmə|piqmentli ocaq|atipik törəmə|abcde)\b/i;

const INFLAMMATORY_OR_HAIR_RE =
  /\b(?:akne|acne|sızanaq|komedon|pustul|papulopustul|rozasea|rosacea|saç tökülmə|alopesiy|telogen|trixolog|ekzema|dermatit|psoriaz|sədəf|ürtiker|səpgi|qızartı|tinea|göbələk)\b/i;

export interface ClinicalAssessmentContext {
  chiefComplaintCategory?: string | null;
  specialtySlug?: string | null;
  affectedAreas?: string[] | null;
  clinicalNotes?: string | null;
}

export interface MorphologyReadoutItem {
  label: string;
  value: string;
}

/**
 * Determines whether a clinical brief represents a pigmented lesion / mole check
 * where international ABCDE melanoma screening criteria are clinically appropriate.
 */
export function isPigmentedLesionBrief(
  brief: ClinicalBrief,
  context?: ClinicalAssessmentContext
): boolean {
  const complaint = (context?.chiefComplaintCategory ?? '').toLowerCase();
  if (complaint === 'mole_check' || complaint === 'mole_lesion') {
    return true;
  }

  const differentialsText = brief.differentialConsiderations
    .map((d) => `${d.condition} ${d.rationale}`)
    .join(' ');
  const combined = [
    brief.clinicalSummary,
    brief.visualFindings ?? '',
    brief.abcdeAssessment ?? '',
    differentialsText,
    context?.clinicalNotes ?? '',
  ].join(' ');

  const hasPigmentedSignal = PIGMENTED_LESION_RE.test(combined);
  if (hasPigmentedSignal) return true;

  if (INFLAMMATORY_OR_HAIR_RE.test(combined)) {
    return false;
  }

  return false;
}

/**
 * Extracts a calm 3-item clinical morphology readout for non-mole inflammatory / hair cases
 * (Localization, Primary elements, Inflammation / spread) instead of forcing melanoma ABCDE.
 */
export function resolveMorphologyReadout(
  brief: ClinicalBrief,
  context?: ClinicalAssessmentContext
): MorphologyReadoutItem[] {
  const focusLabels = (brief.visualFocusRegions ?? []).map((r) => r.label.trim()).filter(Boolean);

  const localization =
    focusLabels.length > 0
      ? focusLabels.slice(0, 2).join(', ')
      : context?.affectedAreas && context.affectedAreas.length > 0
        ? context.affectedAreas
            .filter((a) => a !== 'other' && a !== 'not_specified')
            .map((a) => resolveIntakeEnumLabelAz(a))
            .join(', ') || 'Əyani müayinədə dəqiqləşdiriləcək'
        : 'Görüntü üzrə lokal ocaq';

  const findingsSentence = brief.visualFindings?.trim() || '';
  const firstClause = findingsSentence
    .split(/[.;]\s+/)
    .map((s) => s.trim())
    .filter(Boolean)[0];

  const primaryElements =
    firstClause && firstClause.length <= 140
      ? firstClause
      : brief.differentialConsiderations[0]?.condition || 'Əyani baxışda qiymətləndiriləcək';

  const hasPriorityRegion = (brief.visualFocusRegions ?? []).some((r) => r.severity === 'priority');
  const hasModerateRegion = (brief.visualFocusRegions ?? []).some((r) => r.severity === 'moderate');
  const hasRedFlag = brief.redFlags.length > 0;
  const lowerFindings = `${findingsSentence} ${brief.clinicalSummary}`.toLowerCase();

  let spreadValue = 'Lokal / stabil gediş';
  if (hasRedFlag || hasPriorityRegion || /kəskin|yayıl|şişkin|pustul|iltihab/.test(lowerFindings)) {
    spreadValue = 'Aktiv iltihabi əlamətlər — əyani baxış vacibdir';
  } else if (hasModerateRegion || /qızartı|eritem|qabıq|komedon|papul/.test(lowerFindings)) {
    spreadValue = 'Orta səviyyəli səthi əlamətlər';
  }

  return [
    { label: 'Lokalizasiya', value: localization },
    { label: 'Əsas elementlər', value: primaryElements },
    { label: 'İltihab / yayılma', value: spreadValue },
  ];
}

/**
 * Returns structured 5-tile ABCDE matrix ONLY when appropriate for pigmented lesion / mole evaluation
 * (or when explicitly present in brief without a conflicting non-mole context).
 */
export function resolveAbcdeMatrix(
  brief: ClinicalBrief,
  context?: ClinicalAssessmentContext
): AbcdeCriterion[] {
  if (context && !isPigmentedLesionBrief(brief, context)) {
    return [];
  }

  if (Array.isArray(brief.abcdeMatrix) && brief.abcdeMatrix.length > 0) {
    const byLetter = new Map(brief.abcdeMatrix.map((c) => [c.letter, c]));
    return (['A', 'B', 'C', 'D', 'E'] as const).map(
      (letter) =>
        byLetter.get(letter) ?? {
          letter,
          title: DEFAULT_ABCDE_TITLES[letter],
          status: 'unassessed',
          note: 'Əyani dermatoskopiya zamanı dəqiqləşdiriləcək.',
        }
    );
  }

  if (!isPigmentedLesionBrief(brief, context)) {
    return [];
  }

  const combined = `${brief.abcdeAssessment ?? ''} ${brief.visualFindings ?? ''}`.trim();
  if (!combined) return [];
  const lower = combined.toLowerCase();

  const hasAsymmetry = /asimmetr|qeyri-simmetr/.test(lower);
  const hasBorder = /kənar|sərhəd|qeyri-bərabər|düzənsiz|halqa/.test(lower);
  const hasColor = /rəng|tünd|piqment|eritem|qızart/.test(lower);
  const hasDiameter = /diametr|ölçü|mm|geniş/.test(lower);
  const hasEvolution = /dəyiş|böyü|tündləş|yayıl|təkamül|proqress/.test(lower);

  return [
    {
      letter: 'A',
      title: DEFAULT_ABCDE_TITLES.A,
      status: hasAsymmetry ? 'elevated' : 'watch',
      note: hasAsymmetry
        ? 'Forma asimmetriyası qeyd olunur; optik qiymətləndirmə lazımdır.'
        : 'Klinik foto əsasında ilkin forma simmetriyası izlənilir.',
    },
    {
      letter: 'B',
      title: DEFAULT_ABCDE_TITLES.B,
      status: hasBorder ? 'elevated' : 'watch',
      note: hasBorder
        ? 'Sərhəd konturlarında qeyri-bərabərlik və ya kənar aktivlik görünür.'
        : 'Sərhəd konturları əyani dermatoskopiyada təsdiqlənməlidir.',
    },
    {
      letter: 'C',
      title: DEFAULT_ABCDE_TITLES.C,
      status: hasColor ? 'watch' : 'clear',
      note: hasColor
        ? 'Rəng/piqment və ya eritema ton fərqliliyi müşahidə olunur.'
        : 'Kəskin çoxrəngli piqment variasiyası qeyd olunmayıb.',
    },
    {
      letter: 'D',
      title: DEFAULT_ABCDE_TITLES.D,
      status: hasDiameter ? 'watch' : 'unassessed',
      note: hasDiameter
        ? 'Ölçü və sahə yayılması dermatoskopik şkala ilə ölçülməlidir.'
        : 'Foto miqyası olmadan dəqiq millimetr ölçümü əyani aparılmalıdır.',
    },
    {
      letter: 'E',
      title: DEFAULT_ABCDE_TITLES.E,
      status: hasEvolution ? 'elevated' : 'watch',
      note: hasEvolution
        ? 'Dinamik dəyişiklik qeyd olunur; prioritet baxış tövsiyə edilir.'
        : 'Pasiyentdən son aylardakı ölçü və rəng dinamikası soruşulmalıdır.',
    },
  ];
}
