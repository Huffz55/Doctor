export type FitzpatrickPhototype = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

export type FitzpatrickQuestionKey =
  'eyeColor' | 'hairColor' | 'skinTone' | 'freckles' | 'sunReaction' | 'tanning';

export interface FitzpatrickQuestionOption {
  value: number;
  labelKey: string;
}

export interface FitzpatrickQuestion {
  key: FitzpatrickQuestionKey;
  options: readonly FitzpatrickQuestionOption[];
}

export const FITZPATRICK_QUESTIONS: readonly FitzpatrickQuestion[] = [
  {
    key: 'eyeColor',
    options: [
      { value: 0, labelKey: 'eye_0' },
      { value: 1, labelKey: 'eye_1' },
      { value: 2, labelKey: 'eye_2' },
      { value: 3, labelKey: 'eye_3' },
      { value: 4, labelKey: 'eye_4' },
    ],
  },
  {
    key: 'hairColor',
    options: [
      { value: 0, labelKey: 'hair_0' },
      { value: 1, labelKey: 'hair_1' },
      { value: 2, labelKey: 'hair_2' },
      { value: 3, labelKey: 'hair_3' },
      { value: 4, labelKey: 'hair_4' },
    ],
  },
  {
    key: 'skinTone',
    options: [
      { value: 0, labelKey: 'skin_0' },
      { value: 1, labelKey: 'skin_1' },
      { value: 2, labelKey: 'skin_2' },
      { value: 3, labelKey: 'skin_3' },
      { value: 4, labelKey: 'skin_4' },
    ],
  },
  {
    key: 'freckles',
    options: [
      { value: 0, labelKey: 'freckles_0' },
      { value: 1, labelKey: 'freckles_1' },
      { value: 2, labelKey: 'freckles_2' },
      { value: 3, labelKey: 'freckles_3' },
      { value: 4, labelKey: 'freckles_4' },
    ],
  },
  {
    key: 'sunReaction',
    options: [
      { value: 0, labelKey: 'burn_0' },
      { value: 1, labelKey: 'burn_1' },
      { value: 2, labelKey: 'burn_2' },
      { value: 3, labelKey: 'burn_3' },
      { value: 4, labelKey: 'burn_4' },
    ],
  },
  {
    key: 'tanning',
    options: [
      { value: 0, labelKey: 'tan_0' },
      { value: 1, labelKey: 'tan_1' },
      { value: 2, labelKey: 'tan_2' },
      { value: 3, labelKey: 'tan_3' },
      { value: 4, labelKey: 'tan_4' },
    ],
  },
] as const;

export interface FitzpatrickResult {
  score: number;
  phototype: FitzpatrickPhototype;
  spfRecommendation: 'SPF 50+' | 'SPF 30–50';
  laserSensitivityLevel: 'standard' | 'calibrated' | 'specialized';
}

/**
 * Deterministic Fitzpatrick I–VI classification across 6 clinical questions (0–4 pts each, total 0–24).
 */
export function calculateFitzpatrickResult(answers: readonly number[]): FitzpatrickResult {
  if (answers.length !== FITZPATRICK_QUESTIONS.length) {
    throw new Error(`Expected ${FITZPATRICK_QUESTIONS.length} answers, received ${answers.length}`);
  }

  let score = 0;
  for (const val of answers) {
    if (!Number.isInteger(val) || val < 0 || val > 4) {
      throw new Error(`Invalid Fitzpatrick answer score: ${val}`);
    }
    score += val;
  }

  if (score <= 4) {
    return {
      score,
      phototype: 'I',
      spfRecommendation: 'SPF 50+',
      laserSensitivityLevel: 'standard',
    };
  }
  if (score <= 8) {
    return {
      score,
      phototype: 'II',
      spfRecommendation: 'SPF 50+',
      laserSensitivityLevel: 'standard',
    };
  }
  if (score <= 12) {
    return {
      score,
      phototype: 'III',
      spfRecommendation: 'SPF 50+',
      laserSensitivityLevel: 'calibrated',
    };
  }
  if (score <= 16) {
    return {
      score,
      phototype: 'IV',
      spfRecommendation: 'SPF 30–50',
      laserSensitivityLevel: 'calibrated',
    };
  }
  if (score <= 20) {
    return {
      score,
      phototype: 'V',
      spfRecommendation: 'SPF 30–50',
      laserSensitivityLevel: 'specialized',
    };
  }
  return {
    score,
    phototype: 'VI',
    spfRecommendation: 'SPF 30–50',
    laserSensitivityLevel: 'specialized',
  };
}

export const ABCDE_CRITERIA = ['asymmetry', 'border', 'color', 'diameter', 'evolving'] as const;
export type AbcdeCriterionKey = (typeof ABCDE_CRITERIA)[number];

export interface AbcdeEvaluation {
  checkedCount: number;
  checkedKeys: AbcdeCriterionKey[];
  needsDermatologyCheck: boolean;
}

export function evaluateAbcdeChecklist(
  checked: Partial<Record<AbcdeCriterionKey, boolean>>
): AbcdeEvaluation {
  const checkedKeys = ABCDE_CRITERIA.filter((key) => Boolean(checked[key]));
  return {
    checkedCount: checkedKeys.length,
    checkedKeys,
    needsDermatologyCheck: checkedKeys.length > 0,
  };
}
