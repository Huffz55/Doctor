import type { SiteConfig } from './schema';

/**
 * Pilot Specialist Clinic Configuration — Dr. Pərviz Dadaşov (dermatoloqparviz.az).
 *
 * To clone this Golden Blueprint for another physician or medical specialty,
 * update this file, replace the branch intake JSON schema, and swap the seed dataset.
 */
export const PILOT_CLINIC_CONFIG: SiteConfig = {
  clinicId: 'pilot-parviz-dadashov',
  domain: 'dermatoloqparviz.az',
  doctor: {
    fullName: {
      az: 'Dr. Pərviz Dadaşov',
      ru: 'Др. Парвиз Дадашов',
      en: 'Dr. Parviz Dadashov',
    },
    title: {
      az: 'Həkim Dermatoveneroloq · Trixoloq · Kosmetoloq',
      ru: 'Врач дерматовенеролог · трихолог · косметолог',
      en: 'Specialist Dermatologist, Trichologist & Laser Dermatologist',
    },
    subtitle: {
      az: 'Klinik dermatologiya, rəqəmsal dermatoskopiya, trixologiya və müasir tibbi lazer müalicələri.',
      ru: 'Клиническая дерматология, цифровая дерматоскопия, трихология и современное лазерное лечение.',
      en: 'Clinical dermatology, digital dermoscopy, trichology, and medical laser care in Baku.',
    },
    mission: {
      az: 'Hər pasiyent üçün sübuta əsaslanan dermatoloji diaqnostika, rəqəmsal dermatoskopiya və fərdi müalicə planı — artıq təyinatlarsız, sakit və şəffaf klinik yanaşma.',
      ru: 'Доказательная дерматологическая диагностика, цифровая дерматоскопия и индивидуальный план лечения для каждого пациента — без лишних назначений, в спокойной и понятной клинической обстановке.',
      en: 'Evidence-based dermatologic diagnosis, digital dermoscopy, and an individualized treatment plan for every patient — calm, transparent care without unnecessary prescriptions.',
    },
    experienceYears: 15,
    portraitUrl: '/media/pilot/doctor-portrait.jpg',
  },
  primaryClinic: {
    name: {
      az: 'Məlhəm Beynəlxalq Hospital',
      ru: 'Международный Госпиталь Məlhəm',
      en: 'Məlhəm International Hospital',
    },
    addressLine: {
      az: 'C. Naxçıvanski küçəsi 433',
      ru: 'ул. Дж. Нахчыванского, 433',
      en: 'Nakhchivanski 433',
    },
    district: {
      az: 'Nizami rayonu',
      ru: 'Низаминский район',
      en: 'Nizami District',
    },
    city: {
      az: 'Bakı',
      ru: 'Баку',
      en: 'Baku',
    },
    postalCode: 'AZ1118',
    phoneDisplay: '(077) 712 22 71',
    phoneHref: 'tel:+994777122271',
    whatsappDigits: '994777122271',
    email: 'info@dermatoloqparviz.az',
    weekdayHours: '09:00–16:00',
    mapDirectionsUrl:
      'https://www.google.com/maps/search/?api=1&query=Melhem+Beynelxalq+Hospital+Nakhchivanski+433+Baku',
    coordinatesLabel: '40.4093° N, 49.9482° E',
  },
  socials: {
    whatsapp:
      'https://api.whatsapp.com/send/?phone=994777122271&text&type=phone_number&app_absent=0',
    facebook: 'https://www.facebook.com/perviz.dadashov.7',
    instagram: 'https://www.instagram.com/dermatoloq_dr.parvizdadashov/',
    tiktok: 'https://www.tiktok.com/@dermatokosmetoloq.parviz',
    youtube: 'https://www.youtube.com/watch?v=L-Z_wV9YK3U',
  },
  regionalSummary: {
    saturdayCities: {
      az: 'Lənkəran, Şəki',
      ru: 'Лянкяран, Шеки',
      en: 'Lənkəran, Şəki',
    },
    sundayCities: {
      az: 'Gəncə, Salyan',
      ru: 'Гянджа, Сальян',
      en: 'Gəncə, Salyan',
    },
  },
  ratingSummary: {
    score: 4.9,
    reviewCount: 128,
    sourceLabel: 'Google',
  },
  locales: {
    supported: ['az', 'ru', 'en'],
    defaultLocale: 'az',
    doctorWorkingLocale: 'az',
  },
  retention: {
    defaultDays: 180,
  },
  consent: {
    currentVersion: '2026-12-v1',
  },
  booking: {
    referenceCodePrefix: 'PRV',
    intakeLinkTtlMinutes: 120,
  },
  disclaimers: {
    publicMedical: {
      az: 'Bu səhifədəki məlumatlar yalnız maarifləndirmə məqsədi daşıyır və həkim müayinəsini, diaqnozu və ya fərdi müalicə təyinatını əvəz etmir.',
      ru: 'Информация на этой странице носит исключительно ознакомительный характер и не заменяет очный осмотр врача, постановку диагноза или назначение лечения.',
      en: 'Content on this page is for general educational purposes only and does not replace an in-person clinical examination, diagnosis, or individualized medical treatment.',
    },
    clinicianAi: {
      az: 'Tibbi diaqnoz deyil; yalnız həkimin müayinəöncəsi ilkin qiymətləndirmə dəstəyidir.',
      ru: 'Не является медицинским диагнозом; предназначено исключительно для предварительной врачебной оценки.',
      en: 'Not a medical diagnosis; strictly for pre-visit clinician decision support.',
    },
  },
  announcement: {
    enabled: false,
    text: {
      az: '',
      ru: '',
      en: '',
    },
    tone: 'info',
  },
  features: {
    enableDevices: true,
    // Safe production default: stays off until clinic drops final consented photography
    enableBeforeAfter: false,
    enableReviews: true,
    enableCertificates: true,
    enableOnlineConsultation: false,
    enableRegionalSchedule: true,
    enableAiAssist: true,
    enablePhotoIntake: true,
    enableSelfCheckTools: true,
  },
};
