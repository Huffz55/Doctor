import type { Locale } from '@/lib/db/types';

export interface ProcedureOverview {
  duration: string;
  anesthesia: string;
  sessions: string;
  recovery: string;
}

type LocalizedProcedureOverview = Record<Locale, ProcedureOverview>;

const OVERVIEW_BY_SLUG: Record<string, LocalizedProcedureOverview> = {
  dermatologiya: {
    az: {
      duration: '20–30 dəqiqə',
      anesthesia: 'Tələb olunmur',
      sessions: '1 əsas baxış və nəzarət',
      recovery: 'Dərhal gündəlik həyata dönüş',
    },
    ru: {
      duration: '20–30 минут',
      anesthesia: 'Не требуется',
      sessions: '1 приём и контроль',
      recovery: 'Сразу к обычным делам',
    },
    en: {
      duration: '20–30 minutes',
      anesthesia: 'Not required',
      sessions: '1 consultation and follow-up',
      recovery: 'Immediate return to routine',
    },
  },
  trixologiya: {
    az: {
      duration: '30–40 dəqiqə',
      anesthesia: 'Tələb olunmur',
      sessions: '1 diaqnostika və kurs planı',
      recovery: 'Dərhal gündəlik həyata dönüş',
    },
    ru: {
      duration: '30–40 минут',
      anesthesia: 'Не требуется',
      sessions: '1 диагностика и план курса',
      recovery: 'Сразу к обычным делам',
    },
    en: {
      duration: '30–40 minutes',
      anesthesia: 'Not required',
      sessions: '1 evaluation and course plan',
      recovery: 'Immediate return to routine',
    },
  },
  venerologiya: {
    az: {
      duration: '20–30 dəqiqə',
      anesthesia: 'Tələb olunmur',
      sessions: '1 baxış və laboratoriya nəzarəti',
      recovery: 'Dərhal gündəlik həyata dönüş',
    },
    ru: {
      duration: '20–30 минут',
      anesthesia: 'Не требуется',
      sessions: '1 осмотр и контроль анализов',
      recovery: 'Сразу к обычным делам',
    },
    en: {
      duration: '20–30 minutes',
      anesthesia: 'Not required',
      sessions: '1 exam and lab follow-up',
      recovery: 'Immediate return to routine',
    },
  },
  dermatocerrahiyye: {
    az: {
      duration: '20–45 dəqiqə',
      anesthesia: 'Yerli anesteziya',
      sessions: 'Adətən 1 prosedur',
      recovery: '3–7 gün səthi sağalma',
    },
    ru: {
      duration: '20–45 минут',
      anesthesia: 'Местная анестезия',
      sessions: 'Обычно 1 процедура',
      recovery: '3–7 дней поверхностного заживления',
    },
    en: {
      duration: '20–45 minutes',
      anesthesia: 'Local anesthesia',
      sessions: 'Typically 1 procedure',
      recovery: '3–7 days surface healing',
    },
  },
  'lazer-dermatologiyasi': {
    az: {
      duration: '15–40 dəqiqə',
      anesthesia: 'Yerli soyutma və ya krem',
      sessions: '2–5 seans',
      recovery: '1–5 gün yüngül qızartı',
    },
    ru: {
      duration: '15–40 минут',
      anesthesia: 'Охлаждение или крем',
      sessions: '2–5 сеансов',
      recovery: '1–5 дней лёгкого покраснения',
    },
    en: {
      duration: '15–40 minutes',
      anesthesia: 'Cooling or topical cream',
      sessions: '2–5 sessions',
      recovery: '1–5 days mild redness',
    },
  },
  kosmetologiya: {
    az: {
      duration: '30–45 dəqiqə',
      anesthesia: 'Yerli krem anesteziyası',
      sessions: '1–4 seans',
      recovery: '1–2 gün yüngül həssaslıq',
    },
    ru: {
      duration: '30–45 минут',
      anesthesia: 'Местный крем-анестетик',
      sessions: '1–4 сеанса',
      recovery: '1–2 дня лёгкой чувствительности',
    },
    en: {
      duration: '30–45 minutes',
      anesthesia: 'Topical numbing cream',
      sessions: '1–4 sessions',
      recovery: '1–2 days mild sensitivity',
    },
  },
};

const DEFAULT_OVERVIEW: LocalizedProcedureOverview = OVERVIEW_BY_SLUG.dermatologiya!;

export function getProcedureOverview(slug: string, locale: Locale): ProcedureOverview {
  const entry = OVERVIEW_BY_SLUG[slug] ?? DEFAULT_OVERVIEW;
  return entry[locale] ?? entry.az;
}
