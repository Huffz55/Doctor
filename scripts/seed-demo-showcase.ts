import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { and, eq, inArray, isNull, notInArray, or } from 'drizzle-orm';
import { AFTERCARE_TEMPLATES } from '@/lib/clinical/aftercare-templates';
import { buildFieldAad, encryptField } from '@/lib/crypto/aes-gcm';
import {
  computeIpHmac,
  computePhoneHmac,
  generateSecureToken,
  hashTokenSha256,
  normalizeAzPhone,
} from '@/lib/crypto/blind-index';
import { closeDb, getDb } from '@/lib/db/client';
import {
  aftercareSheets,
  aiAssessments,
  appointmentRequests,
  articles,
  beforeAfterCases,
  blockedDates,
  clinicMediaItems,
  clinicSettings,
  devices,
  intakeAttachments,
  intakeSubmissions,
  patientReviews,
  practiceLocations,
  rateLimitBuckets,
  regionalWaitlist,
  specialties,
} from '@/lib/db/schema';
import { encryptAttachmentPayload } from '@/lib/media/image-validation';
import { getBakuIsoDate } from '@/lib/scheduling/clinic-dates';
import { CLINICAL_PROMPT_VERSION } from '@/modules/ai-assist';
import { ClinicalBriefSchema, type ClinicalBrief } from '@/modules/ai-assist/types';
import { ClinicalAnswersSchema, type ClinicalAnswers } from '@/modules/intake/schema-loader';
import {
  CLINIC_SETTINGS_SINGLETON_ID,
  getOrSeedClinicSettingsRow,
} from '@/modules/site-config/settings-store';

const SYNTHETIC_TEST_REFS = ['PRV-617356', 'PRV-942080', 'PRV-246358'] as const;

const DEMO_REFS = [
  'PRV-900101',
  'PRV-900102',
  'PRV-900103',
  'PRV-900104',
  'PRV-900105',
  'PRV-900106',
  'PRV-900107',
  'PRV-900108',
  'PRV-900109',
  'PRV-900110',
  'PRV-900111',
  'PRV-900112',
] as const;

const PRESERVED_LIVE_REFS = ['PRV-416113', 'PRV-179727'] as const;

const DEMO_WAITLIST_IDS = [
  '10000000-0000-4000-8000-000000000201',
  '10000000-0000-4000-8000-000000000202',
  '10000000-0000-4000-8000-000000000203',
  '10000000-0000-4000-8000-000000000204',
  '10000000-0000-4000-8000-000000000205',
] as const;

const DEMO_MEDIA_IDS = [
  '10000000-0000-4000-8000-000000000301',
  '10000000-0000-4000-8000-000000000302',
  '10000000-0000-4000-8000-000000000303',
  '10000000-0000-4000-8000-000000000304',
  '10000000-0000-4000-8000-000000000305',
  '10000000-0000-4000-8000-000000000306',
  '10000000-0000-4000-8000-000000000307',
  '10000000-0000-4000-8000-000000000308',
  '10000000-0000-4000-8000-000000000309',
  '10000000-0000-4000-8000-000000000310',
] as const;

const DEMO_CLINIC_MEDIA: ReadonlyArray<{
  id: (typeof DEMO_MEDIA_IDS)[number];
  mediaType: 'photo' | 'video_reel';
  category: 'doctor' | 'hospital' | 'procedure' | 'education';
  titleAz: string;
  titleRu: string;
  titleEn: string;
  captionAz: string;
  captionRu: string;
  captionEn: string;
  localImagePath: string;
  videoUrl: string | null;
  durationLabel: string | null;
  displayOrder: number;
}> = [
  {
    id: DEMO_MEDIA_IDS[0],
    mediaType: 'photo',
    category: 'doctor',
    titleAz: 'Fərdi dermatoloji konsultasiya və müalicə planı',
    titleRu: 'Индивидуальная дерматологическая консультация',
    titleEn: 'Individual dermatology consultation and care planning',
    captionAz:
      'Dr. Pərviz Dadaşovun qəbul otağında anamnez, diaqnostik dəyərləndirmə və fərdi müalicə planlaması.',
    captionRu:
      'Сбор анамнеза, клиническая диагностика и составление индивидуального плана лечения на приёме.',
    captionEn:
      'Unhurried clinical history review, diagnostic evaluation, and individualized care planning.',
    localImagePath: '/images/dr-parviz/doctor-desk-consult.jpg',
    videoUrl: null,
    durationLabel: null,
    displayOrder: 1,
  },
  {
    id: DEMO_MEDIA_IDS[1],
    mediaType: 'photo',
    category: 'procedure',
    titleAz: 'Thulium Lazer Lutronic Ultra ilə dəri yenilənməsi',
    titleRu: 'Обновление кожи на лазере Thulium Lutronic Ultra',
    titleEn: 'Skin resurfacing with Lutronic Ultra Thulium Laser',
    captionAz:
      'Piqmentasiya, melazma və dəri tonunun bərabərləşdirilməsi üçün sertifikatlı 1927 nm thulium lazer sistemi.',
    captionRu:
      'Сертифицированная система тулиевого лазера 1927 нм для коррекции пигментации, мелазмы и выравнивания тона.',
    captionEn:
      'Certified 1927 nm thulium laser platform for pigmentation, melasma, and refined skin texture.',
    localImagePath: '/images/dr-parviz/doctor-thulium-laser.jpg',
    videoUrl: null,
    durationLabel: null,
    displayOrder: 2,
  },
  {
    id: DEMO_MEDIA_IDS[2],
    mediaType: 'photo',
    category: 'procedure',
    titleAz: 'Morpheus8 InMode fraksional RF proseduru',
    titleRu: 'Фракционный RF-лифтинг Morpheus8 InMode',
    titleEn: 'Morpheus8 InMode fractional RF procedure',
    captionAz:
      'Akne çapıqlarının hamarlaşdırılması və kollagen bərpası üçün həkim nəzarətli iynəli RF terapiyası.',
    captionRu:
      'Врачебная микроигольчатая RF-терапия для коррекции рубцов постакне и глубокого уплотнения кожи.',
    captionEn:
      'Physician-performed fractional RF microneedling for acne scars and dermal collagen renewal.',
    localImagePath: '/images/dr-parviz/doctor-morpheus8.jpg',
    videoUrl: null,
    durationLabel: null,
    displayOrder: 3,
  },
  {
    id: DEMO_MEDIA_IDS[3],
    mediaType: 'photo',
    category: 'hospital',
    titleAz: 'Məlhəm Beynəlxalq Hospital müayinə və prosedur otağı',
    titleRu: 'Кабинет осмотра и процедур Məlhəm Beynəlxalq Hospital',
    titleEn: 'Consultation and procedure suite at Malham International Hospital',
    captionAz:
      'Təbii gün işıqlı, steril və sakit klinik mühit pasiyentlərin komfortlu müayinəsi üçün hazırlanıb.',
    captionRu:
      'Светлый, стерильный и спокойный кабинет с естественным освещением для комфортного приёма пациентов.',
    captionEn:
      'Sunlit, calm, sterile European dermatology suite prepared for comfortable specialist consultations.',
    localImagePath: '/images/showcase/clinic-room-real.jpg',
    videoUrl: null,
    durationLabel: null,
    displayOrder: 4,
  },
  {
    id: DEMO_MEDIA_IDS[4],
    mediaType: 'photo',
    category: 'procedure',
    titleAz: 'Xalların və dəri törəmələrinin dermatoskopik qiymətləndirilməsi',
    titleRu: 'Дерматоскопическая оценка родинок и образований кожи',
    titleEn: 'Dermoscopic evaluation of moles and skin lesions',
    captionAz: 'Dəri törəmələrinin və piqmentli xalların erkən və ağrısız optik diaqnostikası.',
    captionRu:
      'Ранняя и безболезненная оптическая диагностика новообразований и пигментных родинок.',
    captionEn: 'Early, painless optical specialist assessment of pigmented moles and skin lesions.',
    localImagePath: '/media/pilot/device-dermoscopy.jpg',
    videoUrl: null,
    durationLabel: null,
    displayOrder: 5,
  },
  {
    id: DEMO_MEDIA_IDS[5],
    mediaType: 'photo',
    category: 'procedure',
    titleAz: 'Rəqəmsal trixoskopiya və baş dərisi diaqnostikası',
    titleRu: 'Цифровая трихоскопия и диагностика кожи головы',
    titleEn: 'Digital trichoscopy and scalp follicle diagnostics',
    captionAz:
      'Saç tökülməsi və baş dərisi problemlərinin yüksək optik böyütmədə dəqiq və ağrısız qiymətləndirilməsi.',
    captionRu:
      'Точная безболезненная оценка выпадения волос и состояния фолликулов с высоким оптическим увеличением.',
    captionEn:
      'High-magnification, painless digital trichoscopy to evaluate hair density and follicular health.',
    localImagePath: '/images/showcase/trichology-hair.jpg',
    videoUrl: null,
    durationLabel: null,
    displayOrder: 6,
  },
  {
    id: DEMO_MEDIA_IDS[6],
    mediaType: 'video_reel',
    category: 'education',
    titleAz: 'Bədəninizdə xal varsa, diqqət: Dermatoskopiya',
    titleRu: 'Если на теле есть родинки: дерматоскопия и ABCDE',
    titleEn: 'Checking Moles Safely: Dermoscopy & ABCDE Criteria',
    captionAz:
      'Xallı pasiyentdə anamnez, ABCDE meyarları ilə risk qiymətləndirilməsi və rəqəmsal dermatoskopiya izahı.',
    captionRu: 'Разбор критериев ABCDE и значения дерматоскопии для своевременной оценки родинок.',
    captionEn:
      'How clinical history, ABCDE screening criteria, and digital dermoscopy protect skin health.',
    localImagePath: '/images/dr-parviz/reel-1-poster.jpg',
    videoUrl: '/media/dr-parviz/reel-1.mp4',
    durationLabel: '0:57',
    displayOrder: 1,
  },
  {
    id: DEMO_MEDIA_IDS[7],
    mediaType: 'video_reel',
    category: 'procedure',
    titleAz: 'Klinik dermatoloji və kosmetoloji prosedurlardan özət',
    titleRu: 'Обзор дерматологических и косметологических процедур',
    titleEn: 'Clinical Dermatology & Aesthetic Procedure Highlights',
    captionAz:
      'Həkim nəzarəti altında icra olunan gündəlik dermatoloji, lazer və kosmetoloji prosedurlardan qısa görüntülər.',
    captionRu:
      'Короткий обзор клинических дерматологических, лазерных и косметологических процедур за месяц.',
    captionEn:
      'Highlights of physician-performed dermatology, laser, and aesthetic procedures in clinic.',
    localImagePath: '/images/dr-parviz/reel-procedures-poster.jpg',
    videoUrl: '/media/dr-parviz/reel-procedures.mp4',
    durationLabel: '0:20',
    displayOrder: 2,
  },
  {
    id: DEMO_MEDIA_IDS[8],
    mediaType: 'video_reel',
    category: 'procedure',
    titleAz: 'Krioterapiya: ziyil və döyənəklərin müalicəsi',
    titleRu: 'Криотерапия бородавок и подошвенных образований',
    titleEn: 'Cryotherapy for Plantar Warts and Benign Skin Lesions',
    captionAz:
      'Ayaq altında yerləşən ziyil və döyənəklərin maye azot krioterapiyası ilə təhlükəsiz aradan qaldırılması.',
    captionRu: 'Безопасное лечение подошвенных бородавок методом криотерапии жидким азотом.',
    captionEn:
      'Targeted liquid nitrogen cryotherapy for stubborn plantar warts in the dermatology suite.',
    localImagePath: '/images/dr-parviz/reel-3-poster.jpg',
    videoUrl: '/media/dr-parviz/reel-3.mp4',
    durationLabel: '0:49',
    displayOrder: 3,
  },
  {
    id: DEMO_MEDIA_IDS[9],
    mediaType: 'video_reel',
    category: 'education',
    titleAz: 'Retinol: daha hamar və parlaq dəriyə doğru',
    titleRu: 'Ретинол: правила грамотного ухода за кожей',
    titleEn: 'Retinol in Clinical Skincare: Benefits and Safe Use',
    captionAz:
      'A vitamini törəməsi olan retinolun dəri teksturası, incə qırışlar və dəri tonuna təsiri barədə həkim tövsiyəsi.',
    captionRu:
      'Рекомендации дерматолога о применении ретинола для выравнивания текстуры и тона кожи.',
    captionEn:
      'Dermatologist guidance on introducing retinol safely for smoother texture and even skin tone.',
    localImagePath: '/images/dr-parviz/reel-4-poster.jpg',
    videoUrl: '/media/dr-parviz/reel-4.mp4',
    durationLabel: '1:02',
    displayOrder: 4,
  },
];

const DEMO_FLAGSHIP_DEVICES = [
  {
    slug: 'thulium-laser-lutronic-ultra',
    name: 'Thulium Lazer (Lutronic Ultra)',
    manufacturer: 'Lutronic, South Korea',
    category: {
      az: 'Fraksional Lazer',
      ru: 'Фракционный лазер',
      en: 'Fractional Laser',
    },
    summary: {
      az: 'Piqment ləkələri, melazma, genişlənmiş məsamələr və dəri tonunun bərabərləşdirilməsi üçün qeyri-ablativ 1927 nm thulium lazer sistemi.',
      ru: 'Неабляционный тулиевый лазер 1927 нм для коррекции пигментации, мелазмы, расширенных пор и выравнивания тона кожи.',
      en: 'Non-ablative 1927 nm thulium laser platform for pigmentation, melasma, enlarged pores, and even skin tone.',
    },
    clinicalBenefits: {
      az: [
        'Melazma və günəş ləkələrinə hədəfli təsir',
        'Dərinin üst qatını zədələmədən qısa bərpa müddəti',
        'Dəri fototipinə uyğun fərdi enerji nəzarəti',
      ],
      ru: [
        'Прицельное воздействие на мелазму и солнечную пигментацию',
        'Короткое восстановление без повреждения поверхности кожи',
        'Индивидуальный подбор энергии под фототип кожи',
      ],
      en: [
        'Targeted clearance of melasma and sun spots',
        'Minimal downtime with epidermal sparing',
        'Phototype-calibrated physician energy control',
      ],
    },
    imageUrl: '/images/dr-parviz/doctor-thulium-laser.jpg',
    sortOrder: 1,
  },
  {
    slug: 'morpheus8-inmode-rf',
    name: 'Morpheus8 (InMode RF)',
    manufacturer: 'InMode, Israel',
    category: {
      az: 'İynəli RF Liftinq',
      ru: 'Микроигольчатый RF-лифтинг',
      en: 'Fractional RF Microneedling',
    },
    summary: {
      az: 'Dərinin dərin qatlarında kollagen sintezini aktivləşdirən, akne çapıqları və dəri sallanmasını korreksiya edən fraksional radiotezlik sistemi.',
      ru: 'Фракционная радиочастотная система для глубокой стимуляции коллагена, коррекции рубцов постакне и уплотнения кожи.',
      en: 'Subdermal fractional radiofrequency system for collagen remodeling, acne scar smoothing, and skin tightening.',
    },
    clinicalBenefits: {
      az: [
        'Akne çapıqları və dəri teksturasında nəzərəçarpan hamarlaşma',
        'Cərrahi kəsik olmadan dəri sıxlığının bərpası',
        'Hər nahiyə üçün dəqiq iynə dərinliyi nəzarəti',
      ],
      ru: [
        'Заметное сглаживание рубцов постакне и текстуры',
        'Уплотнение и лифтинг кожи без хирургического вмешательства',
        'Точный контроль глубины воздействия для каждой зоны',
      ],
      en: [
        'Visible smoothing of acne scars and uneven texture',
        'Non-surgical dermal tightening and lifting',
        'Precision depth control tailored to each facial zone',
      ],
    },
    imageUrl: '/images/dr-parviz/doctor-morpheus8.jpg',
    sortOrder: 2,
  },
  {
    slug: 'digital-dermoscopy-system',
    name: 'FotoFinder Digital Dermoscopy',
    manufacturer: 'Germany',
    category: {
      az: 'Rəqəmsal dermatoskopiya',
      ru: 'Цифровая дерматоскопия',
      en: 'Digital Dermoscopy',
    },
    summary: {
      az: 'Dəri törəmələri, nevuslar və saç follikullarının yüksək optik dəqiqliklə görüntülənməsi və müqayisəli izlənməsi.',
      ru: 'Высокоточная оптическая визуализация и динамическое наблюдение новообразований кожи и волосяных фолликулов.',
      en: 'High-resolution optical dermoscopy and trichoscopy enabling longitudinal monitoring of skin lesions and follicles.',
    },
    clinicalBenefits: {
      az: [
        'Atipik xalların erkən mərhələdə aşkarlanması',
        'Ağrısız və şüalanmasız optik müayinə',
        'Saç sıxlığının obyektiv rəqəmsal ölçülməsi',
      ],
      ru: [
        'Раннее выявление атипичных невусов',
        'Безболезненный оптический осмотр без облучения',
        'Объективная цифровая оценка плотности волос',
      ],
      en: [
        'Early detection of atypical pigmented lesions',
        'Painless, radiation-free optical assessment',
        'Objective digital measurement of hair density',
      ],
    },
    imageUrl: '/media/pilot/device-dermoscopy.jpg',
    sortOrder: 3,
  },
];

const DEMO_REAL_BEFORE_AFTER_CASES = [
  {
    slug: 'case-tinea-faciei-mycosis',
    specialtySlug: 'dermatologiya',
    title: {
      az: 'Üz nahiyəsində dəri göbələyinin (mikoz) dermatoloji müalicəsi',
      ru: 'Дерматологическое лечение микоза кожи периорбитальной области',
      en: 'Clinical dermatology clearance of periocular tinea faciei (fungal dermatitis)',
    },
    clinicalContext: {
      az: 'Gözətrafı nahiyədə halqaşəkilli qızartı və qabıqlanma ilə gedən dəri göbələyinin (mikoz) hədəflənmiş antifunqal protokol sonrası tam bərpası.',
      ru: 'Полное разрешение очага микоза кожи вокруг глаза после целенаправленной противогрибковой терапии под контролем врача.',
      en: 'Complete clinical clearance of annular erythematous periocular tinea faciei following targeted physician-guided antifungal therapy.',
    },
    sessionsCount: 2,
    beforeImageUrl: '/images/dr-parviz/case-1-before.jpg',
    afterImageUrl: '/images/dr-parviz/case-1-after.jpg',
    sortOrder: 1,
  },
  {
    slug: 'case-alopecia-eyebrow-hair',
    specialtySlug: 'trixologiya',
    title: {
      az: 'Alopesiya — qaş və saç follikullarının fərdi müalicə ilə bərpası',
      ru: 'Алопеция — восстановление густоты бровей и волосяных фолликулов',
      en: 'Alopecia — individualized restoration of eyebrow and scalp follicle density',
    },
    clinicalContext: {
      az: 'Trixoskopik qiymətləndirmədən sonra dəri və tük follikullarının vəziyyətinə uyğun fərdi müalicə planı ilə qaş və saç sıxlığının bərpası.',
      ru: 'Восстановление роста и плотности бровей по индивидуальному трихологическому протоколу после цифровой трихоскопии.',
      en: 'Restoration of eyebrow and follicular density following digital trichoscopy and an individualized dermatology care protocol.',
    },
    sessionsCount: 3,
    beforeImageUrl: '/images/dr-parviz/case-2-before.jpg',
    afterImageUrl: '/images/dr-parviz/case-2-after.jpg',
    sortOrder: 2,
  },
  {
    slug: 'case-acne-vulgaris-clearance',
    specialtySlug: 'dermatologiya',
    title: {
      az: 'İltihablı akne xəstəliyinin kompleks dermatoloji müalicəsi',
      ru: 'Комплексное дерматологическое лечение воспалительного акне',
      en: 'Comprehensive medical dermatology clearance of inflammatory acne vulgaris',
    },
    clinicalContext: {
      az: 'Yanaq və çənə nahiyəsində yayılmış iltihablı akne səpgilərinin çapıq qalmadan sistemli və yerli dermatoloji protokol ilə tam təmizlənməsi.',
      ru: 'Стойкое очищение кожи при воспалительном акне на щеках и подбородке по индивидуальной схеме системной и наружной терапии.',
      en: 'Sustained clearance of bilateral inflammatory facial acne via a physician-supervised systemic and topical protocol.',
    },
    sessionsCount: 3,
    beforeImageUrl: '/images/dr-parviz/case-3-before.jpg',
    afterImageUrl: '/images/dr-parviz/case-3-after.jpg',
    sortOrder: 3,
  },
] as const;

const DEMO_REVIEW_SLUG = 'demo-showcase-pending-review';
const DEMO_BLOCKED_REASON = 'Beynəlxalq dermatologiya konqresi';
const RETENTION_DAYS = 90;

interface DemoAppointmentSpec {
  referenceCode: (typeof DEMO_REFS)[number];
  patientName: string;
  patientPhone: string;
  locationSlug: string;
  consultationType: 'in_clinic' | 'regional' | 'online';
  specialtySlug: string;
  offsetDays: number;
  preferredTimeWindow: 'morning' | 'midday' | 'afternoon' | 'any';
  status: 'pending' | 'confirmed' | 'rescheduled' | 'cancelled' | 'completed' | 'no_show';
  clinicianNote?: string;
  patientConfirmedHoursAgo?: number;
  followUpOffsetDays?: number;
  followUpReason?: string;
  rescheduleRequestedOffsetDays?: number;
  rescheduleNote?: string;
  attachAftercare?: boolean;
  attachIntakeBrief?: boolean;
  attachDermPhotoBrief?: boolean;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

function addHours(base: Date, hours: number): Date {
  return new Date(base.getTime() + hours * 60 * 60 * 1000);
}

const DEMO_APPOINTMENTS: readonly DemoAppointmentSpec[] = [
  {
    referenceCode: 'PRV-900101',
    patientName: 'Aynur Məmmədova',
    patientPhone: '+994503124567',
    locationSlug: 'baku-melhem',
    consultationType: 'in_clinic',
    specialtySlug: 'lazer-dermatologiyasi',
    offsetDays: -24,
    preferredTimeWindow: 'morning',
    status: 'completed',
    clinicianNote:
      'Fraksional lazer 1-ci seans problemsiz icra olundu. Yüngül eritema normaldır; 7 gün bərpaedici krem və gündəlik SPF 50 təyin edildi. 3 həftə sonra 2-ci seans planlaşdırılır.',
    attachAftercare: true,
  },
  {
    referenceCode: 'PRV-900102',
    patientName: 'Elvin Həsənov',
    patientPhone: '+994552891430',
    locationSlug: 'lenkeran',
    consultationType: 'regional',
    specialtySlug: 'dermatologiya',
    offsetDays: -18,
    preferredTimeWindow: 'midday',
    status: 'completed',
  },
  {
    referenceCode: 'PRV-900103',
    patientName: 'Nigar Əliyeva',
    patientPhone: '+994704158821',
    locationSlug: 'baku-melhem',
    consultationType: 'in_clinic',
    specialtySlug: 'trixologiya',
    offsetDays: -12,
    preferredTimeWindow: 'afternoon',
    status: 'completed',
    followUpOffsetDays: 3,
    followUpReason: 'Nəzarət müayinəsi',
  },
  {
    referenceCode: 'PRV-900104',
    patientName: 'Rəşad Quliyev',
    patientPhone: '+994506342190',
    locationSlug: 'gence',
    consultationType: 'regional',
    specialtySlug: 'dermatocerrahiyye',
    offsetDays: -8,
    preferredTimeWindow: 'morning',
    status: 'completed',
  },
  {
    referenceCode: 'PRV-900105',
    patientName: 'Aynur Məmmədova',
    patientPhone: '+994503124567',
    locationSlug: 'baku-melhem',
    consultationType: 'in_clinic',
    specialtySlug: 'lazer-dermatologiyasi',
    offsetDays: -5,
    preferredTimeWindow: 'midday',
    status: 'completed',
    followUpOffsetDays: 6,
    followUpReason: 'Növbəti seans',
  },
  {
    referenceCode: 'PRV-900106',
    patientName: 'Tural Babayev',
    patientPhone: '+994557419023',
    locationSlug: 'online',
    consultationType: 'online',
    specialtySlug: 'dermatologiya',
    offsetDays: -3,
    preferredTimeWindow: 'afternoon',
    status: 'cancelled',
  },
  {
    referenceCode: 'PRV-900107',
    patientName: 'Günel İsmayılova',
    patientPhone: '+994508193456',
    locationSlug: 'baku-melhem',
    consultationType: 'in_clinic',
    specialtySlug: 'trixologiya',
    offsetDays: 0,
    preferredTimeWindow: 'morning',
    status: 'confirmed',
    patientConfirmedHoursAgo: 18,
    attachIntakeBrief: true,
  },
  {
    referenceCode: 'PRV-900108',
    patientName: 'Fərid Nəsirov',
    patientPhone: '+994705286714',
    locationSlug: 'online',
    consultationType: 'online',
    specialtySlug: 'dermatologiya',
    offsetDays: 0,
    preferredTimeWindow: 'afternoon',
    status: 'confirmed',
    attachDermPhotoBrief: true,
  },
  {
    referenceCode: 'PRV-900109',
    patientName: 'Leyla Kərimova',
    patientPhone: '+994553907612',
    locationSlug: 'baku-melhem',
    consultationType: 'in_clinic',
    specialtySlug: 'kosmetologiya',
    offsetDays: 1,
    preferredTimeWindow: 'morning',
    status: 'confirmed',
    patientConfirmedHoursAgo: 2,
  },
  {
    referenceCode: 'PRV-900110',
    patientName: 'Aynur Məmmədova',
    patientPhone: '+994503124567',
    locationSlug: 'baku-melhem',
    consultationType: 'in_clinic',
    specialtySlug: 'lazer-dermatologiyasi',
    offsetDays: 1,
    preferredTimeWindow: 'midday',
    status: 'confirmed',
  },
  {
    referenceCode: 'PRV-900111',
    patientName: 'Kamran Əhmədov',
    patientPhone: '+994509123348',
    locationSlug: 'seki',
    consultationType: 'regional',
    specialtySlug: 'dermatologiya',
    offsetDays: 4,
    preferredTimeWindow: 'morning',
    status: 'pending',
    rescheduleRequestedOffsetDays: 8,
    rescheduleNote:
      'İş qrafikimlə əlaqədar olaraq qəbulu gələn həftəyə keçirmək istəyirəm, zəhmət olmasa.',
  },
  {
    referenceCode: 'PRV-900112',
    patientName: 'Səbinə Rzayeva',
    patientPhone: '+994556048921',
    locationSlug: 'lenkeran',
    consultationType: 'regional',
    specialtySlug: 'venerologiya',
    offsetDays: 7,
    preferredTimeWindow: 'midday',
    status: 'pending',
  },
];

const DEMO_WAITLIST_ENTRIES = [
  {
    id: DEMO_WAITLIST_IDS[0],
    city: 'lenkeran',
    fullName: 'Orxan Məlikov',
    phone: '+994504412289',
    specialtySlug: 'dermatologiya',
  },
  {
    id: DEMO_WAITLIST_IDS[1],
    city: 'lenkeran',
    fullName: 'Zəhra İbrahimova',
    phone: '+994553187740',
    specialtySlug: 'trixologiya',
  },
  {
    id: DEMO_WAITLIST_IDS[2],
    city: 'gence',
    fullName: 'Vüsal Cəfərov',
    phone: '+994702956103',
    specialtySlug: 'lazer-dermatologiyasi',
  },
  {
    id: DEMO_WAITLIST_IDS[3],
    city: 'gence',
    fullName: 'Nərmin Hüseynova',
    phone: '+994507634812',
    specialtySlug: 'dermatologiya',
  },
  {
    id: DEMO_WAITLIST_IDS[4],
    city: 'seki',
    fullName: 'Elnur Mustafayev',
    phone: '+994558201945',
    specialtySlug: 'dermatocerrahiyye',
  },
] as const;

function buildDemoIntakeAnswers(): ClinicalAnswers {
  return ClinicalAnswersSchema.parse({
    intakeMode: 'full',
    ageBand: '30_44',
    sexAtBirth: 'female',
    chiefComplaintCategory: 'hair_loss',
    affectedAreas: ['scalp'],
    symptomDuration: '1_6_months',
    symptomSeverity: 6,
    symptomProgression: 'worsening',
    warningSigns: [],
    allergies: ['Yoxdur'],
    currentMedications: ['Vitamin D3 1000 IU (qeyri-müntəzəm)'],
    priorTreatments: ['Saç tökülməsinə qarşı şampun'],
    comorbidityFlags: [],
    clinicalNotes:
      'Son 4 aydır saçlarda diffuz seyrəlmə və yuyulma zamanı artan tökülmə müşahidə olunur. Son qan analizləri əlavə olunub.',
  });
}

function buildDemoClinicalBrief(): ClinicalBrief {
  return ClinicalBriefSchema.parse({
    clinicalSummary:
      '30–44 yaşlı qadın pasiyentdə son 4 aydır proqressivləşən diffuz saç tökülməsi qeyd olunur. Kliniki mənzərə və təqdim edilən laborator nəticələr fonunda defisit mənşəli telogen effluvium əsas ilkin istiqamət kimi dəyərləndirilməlidir.',
    visualFindings: null,
    abcdeAssessment: null,
    imageQualityNote: null,
    documentFindings:
      'Laborator PDF hesabatında 25-OH Vitamin D (14.2 ng/mL; norma ≥30 ng/mL) və Ferritin (11.8 ng/mL; saç böyüməsi üçün optimal ≥40–50 ng/mL) göstəriciləri əhəmiyyətli dərəcədə aşağıdır. Hemogramda yüngül mikrositar meyllilik qeyd olunur, TSH (2.1 mIU/L) və sərbəst T4 normal hüdudlardadır.',
    labMetrics: [
      {
        name: '25-OH Vitamin D',
        value: 14.2,
        unit: 'ng/mL',
        refMin: 30,
        refMax: 80,
        refLabel: 'norma ≥30 ng/mL',
        status: 'low',
      },
      {
        name: 'Ferritin',
        value: 11.8,
        unit: 'ng/mL',
        refMin: 40,
        refMax: 150,
        refLabel: 'optimal 40–150 ng/mL',
        status: 'low',
      },
      {
        name: 'TSH',
        value: 2.1,
        unit: 'mIU/L',
        refMin: 0.4,
        refMax: 4.0,
        refLabel: 'norma 0.4–4.0 mIU/L',
        status: 'normal',
      },
    ],
    differentialConsiderations: [
      {
        condition: 'Xroniki telogen effluvium (dəmir və Vitamin D defisiti fonunda)',
        rationale:
          '4 aylıq diffuz saç tökülməsi və aşağı ferritin/Vitamin D səviyyələri ilə yüksək uyğunluq göstərir.',
        likelihoodBand: 'primary_consideration',
      },
      {
        condition: 'Erkən mərhələli qadın tipli androgenetik alopesiya',
        rationale:
          'Mərkəzi ayrım xəttində miniatürləşmənin inkarı üçün trixoskopik qiymətləndirmə tələb olunur.',
        likelihoodBand: 'secondary_consideration',
      },
      {
        condition: 'Subklinik endokrin və ya qidalanma mənşəli saç tökülməsi',
        rationale:
          'TSH normal olsa da, B12, sink və menstrual qan itkisi fonunda əlavə defisitlər nəzərdən keçirilməlidir.',
        likelihoodBand: 'rule_out',
      },
    ],
    redFlags: [
      {
        finding: 'Kəskin aşağı ferritin səviyyəsi (11.8 ng/mL)',
        urgency: 'priority_review',
        reason:
          'Dəmir ehtiyatının ciddi azalması həm saç follikul dövrünü ləngidir, həm də anemiya baxımından sistemik korreksiya tələb edir.',
      },
    ],
    suggestedFollowUpQuestions: [
      'Son 6 ayda güclü stress, əməliyyat, infeksion xəstəlik və ya kəskin çəki itkisi olubmu?',
      'Menstrual tsikl müntəzəmdirmi və qanaxma intensivliyində artım müşahidə olunurmu?',
      'Ailədə erkən yaşda saç seyrəlməsi tarixçəsi varmı?',
      'Dəmir preparatlarına qarşı mədə-bağırsaq dözümsüzlüyü olubmu?',
    ],
    mandatoryDisclaimer:
      'Bu xülasə yalnız həkim üçün qərar dəstəyi məqsədi daşıyır və qəti tibbi diaqnoz deyil. Yekun kliniki qiymətləndirmə və müalicə planı trixoskopik müayinə əsasında həkim tərəfindən müəyyən edilir.',
  });
}

function buildDemoDermPhotoAnswers(): ClinicalAnswers {
  return ClinicalAnswersSchema.parse({
    intakeMode: 'full',
    ageBand: '30_44',
    sexAtBirth: 'male',
    chiefComplaintCategory: 'rash_itching',
    affectedAreas: ['face'],
    symptomDuration: '1_4_weeks',
    symptomSeverity: 7,
    symptomProgression: 'worsening',
    warningSigns: ['spreading_swelling'],
    allergies: ['Yoxdur'],
    currentMedications: ['Hidrokortizon 1% krem (özbaşına, 5 gün)'],
    priorTreatments: ['Nəmləndirici krem'],
    comorbidityFlags: [],
    clinicalNotes:
      'Gözətrafı və yanaq nahiyəsində son 3 həftədir halqaşəkilli qızartı və yüngül qabıqlanma genişlənir. Kortikosteroid kremdən sonra kənar sərhədi daha qabarıq olub.',
  });
}

function buildDemoDermPhotoBrief(): ClinicalBrief {
  return ClinicalBriefSchema.parse({
    clinicalSummary:
      '30–44 yaşlı kişi pasiyentdə gözətrafı və yanaq nahiyəsində son 3 həftədə genişlənən, mərkəzi nisbətən solğun, kənarları aktiv qabarıq eritematoz-skvamoz ocaq izlənilir. Özbaşına kortikosteroid istifadəsi fonunda maskalanmış tinea faciei (tinea incognito) ilk sırada dəyərləndirilməlidir.',
    visualFindings:
      'Gözətrafı sahədə aydın seçilən halqaşəkilli eritematoz sərhəd, periferik incə qabıqlanma və mərkəzi hissədə nisbi açılma görünür. İkinci fotoda yanaq nahiyəsində yayılmış iltihablı papulopustulyar elementlər izlənilir.',
    abcdeAssessment:
      'Piqmentli melanositik törəmədən çox iltihabi/mikotik səth ocağı xüsusiyyətləri üstünlük təşkil edir; kənar aktivliyi və son 3 həftədə dinamik genişlənmə səbəbindən dermatoskopiya və KOH qaşıntı testi məsləhətdir.',
    imageQualityNote:
      'Gün işığı altında çəkilmiş kadrlar səth konturunu aydın göstərir; dəqiq vaskulyar və follikulyar mənzərə üçün polyarizasiyalı dermatoskopiya tövsiyə olunur.',
    documentFindings: null,
    visualFocusRegions: [
      {
        x: 52,
        y: 48,
        radius: 17,
        label: 'Aktiv eritematoz halqa sərhədi',
        severity: 'priority',
        photoIndex: 0,
      },
      {
        x: 42,
        y: 62,
        radius: 11,
        label: 'Periferik incə qabıqlanma',
        severity: 'moderate',
        photoIndex: 0,
      },
      {
        x: 54,
        y: 52,
        radius: 18,
        label: 'İltihablı papulopustulyar ocaq',
        severity: 'moderate',
        photoIndex: 1,
      },
    ],
    abcdeMatrix: [
      {
        letter: 'A',
        title: 'Asimmetriya',
        status: 'watch',
        note: 'Ocaq qismən qeyri-simmetrik oval kontura malikdir.',
      },
      {
        letter: 'B',
        title: 'Sərhəd',
        status: 'elevated',
        note: 'Periferik aktiv, qabarıq və qabıqlı sərhəd zonası seçilir.',
      },
      {
        letter: 'C',
        title: 'Rəng',
        status: 'watch',
        note: 'Kənarlarda çəhrayı-qırmızı eritema, mərkəzdə nisbi solğunluq var.',
      },
      {
        letter: 'D',
        title: 'Diametr',
        status: 'watch',
        note: 'Təqribən >15 mm sahəni əhatə edir; əyani şkala ilə ölçülməlidir.',
      },
      {
        letter: 'E',
        title: 'Təkamül',
        status: 'elevated',
        note: 'Son 3 həftədə kortikosteroid sonrası periferiyaya genişlənib.',
      },
    ],
    differentialConsiderations: [
      {
        condition: 'Tinea faciei / Tinea incognito (dəri göbələyi)',
        rationale:
          'Halqaşəkilli aktiv qabıqlı sərhəd və yerli steroid krem istifadəsindən sonra yayılma klassik klinik uyğunluq verir.',
        likelihoodBand: 'primary_consideration',
      },
      {
        condition: 'Allergik kontakt dermatit və ya seboreyalı dermatit',
        rationale:
          'Gözətrafı nazik dəridə eritema və qabıqlanma ilə gedən qeyri-infeksion dermatitlər ayırd edilməlidir.',
        likelihoodBand: 'secondary_consideration',
      },
      {
        condition: 'Subakut kutan lupus eritematozus (SCLE)',
        rationale:
          'Günəşə məruz qalan üz nahiyəsində annulyar eritematoz plakların inkarı üçün fotosensitivlik anamnezi yoxlanmalıdır.',
        likelihoodBand: 'rule_out',
      },
    ],
    redFlags: [
      {
        finding: 'Gözətrafı nahiyədə genişlənən ocaq + yerli steroid istifadəsi',
        urgency: 'priority_review',
        reason:
          'Periorbital sahədə kortikosteroid davam etdirilməsi həm göbələk yayılmasını sürətləndirə, həm də dəri atrofiyası yarada bilər.',
      },
    ],
    suggestedFollowUpQuestions: [
      'Ev heyvanları (pişik, it) ilə təmas və ya idman zalında ortaq dəsmal istifadəsi olubmu?',
      'Hidrokortizon kremini dayandırdıqdan sonra qaşınma və qızartı artıbmı?',
      'Bədənin digər nahiyələrində, ayaq barmaqları arasında və ya dırnaqlarda oxşar dəyişiklik varmı?',
      'Günəş işığına çıxdıqda qızartı kəskinləşirmi?',
    ],
    mandatoryDisclaimer:
      'Bu xülasə yalnız həkim üçün qərar dəstəyi məqsədi daşıyır və qəti tibbi diaqnoz deyil. Yekun qiymətləndirmə dermatoskopiya və laborator təsdiq əsasında həkim tərəfindən aparılır.',
  });
}

async function main() {
  const db = getDb();
  const now = new Date();
  const todayIso = getBakuIsoDate(now, 0);
  const tomorrowIso = getBakuIsoDate(now, 1);
  const blockedDateIso = getBakuIsoDate(now, 10);
  const retentionExpiresAt = addDays(now, RETENTION_DAYS);

  try {
    // 1. Clean slate & unlock rate limit buckets
    await db.delete(rateLimitBuckets);

    const refsToClean = [...SYNTHETIC_TEST_REFS, ...DEMO_REFS];

    const existingToClean = await db
      .select({ id: appointmentRequests.id, referenceCode: appointmentRequests.referenceCode })
      .from(appointmentRequests)
      .where(inArray(appointmentRequests.referenceCode, refsToClean));

    const idsToClean = existingToClean.map((row) => row.id);

    if (idsToClean.length > 0) {
      await db
        .delete(intakeSubmissions)
        .where(
          or(
            inArray(intakeSubmissions.appointmentRequestId, idsToClean),
            inArray(intakeSubmissions.referenceCodeProvided, refsToClean)
          )
        );
      await db.delete(appointmentRequests).where(inArray(appointmentRequests.id, idsToClean));
    } else {
      await db
        .delete(intakeSubmissions)
        .where(inArray(intakeSubmissions.referenceCodeProvided, refsToClean));
    }

    // Lookup existing locations & specialties
    const [locationRows, specialtyRows, preservedRows] = await Promise.all([
      db.select({ id: practiceLocations.id, slug: practiceLocations.slug }).from(practiceLocations),
      db.select({ id: specialties.id, slug: specialties.slug }).from(specialties),
      db
        .select({ referenceCode: appointmentRequests.referenceCode })
        .from(appointmentRequests)
        .where(inArray(appointmentRequests.referenceCode, [...PRESERVED_LIVE_REFS])),
    ]);

    const locationBySlug = new Map(locationRows.map((row) => [row.slug, row.id]));
    const specialtyBySlug = new Map(specialtyRows.map((row) => [row.slug, row.id]));

    const resolveLocationId = (slug: string): string => {
      const id = locationBySlug.get(slug);
      if (!id) {
        throw new Error(
          `Practice location "${slug}" not found. Run "npm run db:seed" before "npm run seed:demo".`
        );
      }
      return id;
    };

    const resolveSpecialtyId = (slug: string): string | null => specialtyBySlug.get(slug) ?? null;

    // 2. Seed 12 realistic Azerbaijani appointments
    const laserTemplate = AFTERCARE_TEMPLATES.find((t) => t.key === 'laser_post_care')!;
    let statusDemoRef = '';
    let statusDemoLast4 = '';

    for (const spec of DEMO_APPOINTMENTS) {
      const appointmentId = randomUUID();
      const normalizedPhone = normalizeAzPhone(spec.patientPhone);
      const phoneHmac = computePhoneHmac(normalizedPhone);
      const preferredDate = getBakuIsoDate(now, spec.offsetDays);

      const createdAt =
        spec.offsetDays < 0
          ? addDays(now, spec.offsetDays - 2)
          : addHours(now, -Math.max(4, (12 - spec.offsetDays) * 3));

      const patientNameEnc = encryptField(
        spec.patientName,
        buildFieldAad('appointment_requests', appointmentId, 'patient_name_enc')
      );
      const patientPhoneEnc = encryptField(
        normalizedPhone,
        buildFieldAad('appointment_requests', appointmentId, 'patient_phone_enc')
      );
      const clinicianNoteCiphertext = spec.clinicianNote
        ? encryptField(
            spec.clinicianNote,
            buildFieldAad('appointment_requests', appointmentId, 'clinician_note_ciphertext')
          )
        : null;
      const patientRequestNoteCiphertext = spec.rescheduleNote
        ? encryptField(
            spec.rescheduleNote,
            buildFieldAad('appointment_requests', appointmentId, 'patient_request_note_ciphertext')
          )
        : null;

      await db.insert(appointmentRequests).values({
        id: appointmentId,
        referenceCode: spec.referenceCode,
        consultationType: spec.consultationType,
        locationId: resolveLocationId(spec.locationSlug),
        specialtyId: resolveSpecialtyId(spec.specialtySlug),
        preferredDate,
        preferredTimeWindow: spec.preferredTimeWindow,
        patientNameEnc,
        patientPhoneEnc,
        patientPhoneHmac: phoneHmac,
        phoneHash: phoneHmac,
        clinicianNoteCiphertext,
        patientLocale: 'az',
        status: spec.status,
        patientRequestType: spec.rescheduleRequestedOffsetDays ? 'reschedule' : null,
        patientRequestedDate: spec.rescheduleRequestedOffsetDays
          ? getBakuIsoDate(now, spec.rescheduleRequestedOffsetDays)
          : null,
        patientRequestNoteCiphertext,
        patientConfirmedAt:
          typeof spec.patientConfirmedHoursAgo === 'number'
            ? addHours(now, -spec.patientConfirmedHoursAgo)
            : null,
        followUpDate:
          typeof spec.followUpOffsetDays === 'number'
            ? getBakuIsoDate(now, spec.followUpOffsetDays)
            : null,
        followUpReason: spec.followUpReason ?? null,
        followUpStatus: typeof spec.followUpOffsetDays === 'number' ? 'pending' : null,
        retentionExpiresAt,
        createdAt,
        updatedAt: now,
      });

      if (spec.offsetDays === 1 && spec.patientConfirmedHoursAgo === undefined) {
        statusDemoRef = spec.referenceCode;
        statusDemoLast4 = normalizedPhone.slice(-4);
      }

      // Attach encrypted Aftercare Sheet to Aynur Məmmədova's completed laser visit
      if (spec.attachAftercare) {
        const sheetId = randomUUID();
        const shareToken = generateSecureToken(24);
        const payload = JSON.stringify({
          instructions: laserTemplate.instructions,
          warningSigns: laserTemplate.warningSigns,
          nextStepNote: laserTemplate.nextStepNote,
        });
        const instructionsCiphertext = encryptField(
          payload,
          buildFieldAad('aftercare_sheets', sheetId, 'instructions_ciphertext')
        );

        await db.insert(aftercareSheets).values({
          id: sheetId,
          appointmentId,
          templateKey: laserTemplate.key,
          title: laserTemplate.title,
          instructionsCiphertext,
          shareTokenHash: hashTokenSha256(shareToken),
          expiresAt: addDays(now, 30),
          createdAt: addDays(now, spec.offsetDays),
        });
      }

      // Attach completed Intake + AI Clinical Brief (with Vitamin D / Ferritin lab findings)
      if (spec.attachIntakeBrief) {
        const intakeId = randomUUID();
        const assessmentId = randomUUID();
        const answers = buildDemoIntakeAnswers();
        const brief = buildDemoClinicalBrief();

        await db.insert(intakeSubmissions).values({
          id: intakeId,
          appointmentRequestId: appointmentId,
          source: 'post_booking',
          specialtySlug: spec.specialtySlug,
          schemaVersion: '1.0.0',
          submissionLocale: 'az',
          referenceCodeProvided: spec.referenceCode,
          patientNameEnc: encryptField(
            spec.patientName,
            buildFieldAad('intake_submissions', intakeId, 'patient_name_enc')
          ),
          patientPhoneEnc: encryptField(
            normalizedPhone,
            buildFieldAad('intake_submissions', intakeId, 'patient_phone_enc')
          ),
          patientPhoneHmac: phoneHmac,
          answersEnc: encryptField(
            JSON.stringify(answers),
            buildFieldAad('intake_submissions', intakeId, 'answers_enc')
          ),
          consentVersion: '2026-01',
          consentAcceptedAt: addHours(now, -20),
          consentLocale: 'az',
          consentIpHmac: computeIpHmac('127.0.0.1'),
          retentionExpiresAt,
          createdAt: addHours(now, -20),
          updatedAt: addHours(now, -20),
        });

        await db.insert(aiAssessments).values({
          id: assessmentId,
          intakeSubmissionId: intakeId,
          status: 'completed',
          provider: 'gemini',
          modelName: 'gemini-2.5-flash',
          outputLocale: 'az',
          promptVersion: CLINICAL_PROMPT_VERSION,
          briefEnc: encryptField(
            JSON.stringify(brief),
            buildFieldAad('ai_assessments', assessmentId, 'brief_enc')
          ),
          redFlagCount: brief.redFlags.length,
          errorCode: null,
          attemptCount: 1,
          latencyMs: 1840,
          completedAt: addHours(now, -20),
          retentionExpiresAt,
          createdAt: addHours(now, -20),
          updatedAt: addHours(now, -20),
        });
      }

      // Attach Dermatology Photo Intake + Encrypted Clinical Photos + Visual AI Brief (focus regions + ABCDE)
      if (spec.attachDermPhotoBrief) {
        const intakeId = randomUUID();
        const assessmentId = randomUUID();
        const answers = buildDemoDermPhotoAnswers();
        const brief = buildDemoDermPhotoBrief();

        await db.insert(intakeSubmissions).values({
          id: intakeId,
          appointmentRequestId: appointmentId,
          source: 'post_booking',
          specialtySlug: spec.specialtySlug,
          schemaVersion: '1.0.0',
          submissionLocale: 'az',
          referenceCodeProvided: spec.referenceCode,
          patientNameEnc: encryptField(
            spec.patientName,
            buildFieldAad('intake_submissions', intakeId, 'patient_name_enc')
          ),
          patientPhoneEnc: encryptField(
            normalizedPhone,
            buildFieldAad('intake_submissions', intakeId, 'patient_phone_enc')
          ),
          patientPhoneHmac: phoneHmac,
          answersEnc: encryptField(
            JSON.stringify(answers),
            buildFieldAad('intake_submissions', intakeId, 'answers_enc')
          ),
          consentVersion: '2026-01',
          consentAcceptedAt: addHours(now, -14),
          consentLocale: 'az',
          consentIpHmac: computeIpHmac('127.0.0.1'),
          retentionExpiresAt,
          createdAt: addHours(now, -14),
          updatedAt: addHours(now, -14),
        });

        const photoSpecs: ReadonlyArray<{
          file: string;
          angleLabel: 'closeup' | 'overview';
          offsetMinutes: number;
        }> = [
          {
            file: 'public/images/dr-parviz/case-1-before.jpg',
            angleLabel: 'closeup',
            offsetMinutes: -14 * 60,
          },
          {
            file: 'public/images/dr-parviz/case-3-before.jpg',
            angleLabel: 'overview',
            offsetMinutes: -14 * 60 + 2,
          },
        ];

        for (const photo of photoSpecs) {
          const filePath = path.resolve(process.cwd(), photo.file);
          const bytes = await readFile(filePath);
          const attachmentId = randomUUID();
          await db.insert(intakeAttachments).values({
            id: attachmentId,
            intakeSubmissionId: intakeId,
            payloadEnc: encryptAttachmentPayload(bytes, attachmentId),
            mimeType: 'image/jpeg',
            byteSize: bytes.byteLength,
            angleLabel: photo.angleLabel,
            retentionExpiresAt,
            createdAt: new Date(now.getTime() + photo.offsetMinutes * 60 * 1000),
          });
        }

        await db.insert(aiAssessments).values({
          id: assessmentId,
          intakeSubmissionId: intakeId,
          status: 'completed',
          provider: 'gemini',
          modelName: 'gemini-2.5-flash',
          outputLocale: 'az',
          promptVersion: CLINICAL_PROMPT_VERSION,
          briefEnc: encryptField(
            JSON.stringify(brief),
            buildFieldAad('ai_assessments', assessmentId, 'brief_enc')
          ),
          redFlagCount: brief.redFlags.length,
          errorCode: null,
          attemptCount: 1,
          latencyMs: 2140,
          completedAt: addHours(now, -14),
          retentionExpiresAt,
          createdAt: addHours(now, -14),
          updatedAt: addHours(now, -14),
        });
      }
    }

    // 3. Regional Waitlist (5 idempotent waiting entries: Lənkəran 2, Gəncə 2, Şəki 1)
    await db.delete(regionalWaitlist).where(inArray(regionalWaitlist.id, [...DEMO_WAITLIST_IDS]));

    for (let i = 0; i < DEMO_WAITLIST_ENTRIES.length; i++) {
      const entry = DEMO_WAITLIST_ENTRIES[i]!;
      const normalizedPhone = normalizeAzPhone(entry.phone);
      await db.insert(regionalWaitlist).values({
        id: entry.id,
        city: entry.city,
        fullNameCiphertext: encryptField(
          entry.fullName,
          buildFieldAad('regional_waitlist', entry.id, 'full_name_ciphertext')
        ),
        phoneCiphertext: encryptField(
          normalizedPhone,
          buildFieldAad('regional_waitlist', entry.id, 'phone_ciphertext')
        ),
        specialtySlug: entry.specialtySlug,
        status: 'waiting',
        createdAt: addHours(now, -(i + 1) * 14),
      });
    }

    // 4. Pending Verified Review (idempotent unpublished verified review)
    await db.delete(patientReviews).where(eq(patientReviews.slug, DEMO_REVIEW_SLUG));

    await db.insert(patientReviews).values({
      slug: DEMO_REVIEW_SLUG,
      authorDisplayName: 'Nigar Ə.',
      specialtyId: resolveSpecialtyId('trixologiya'),
      rating: 5,
      quote: {
        az: 'Dr. Pərvin xanımın diqqətli yanaşması və trixoskopiya müayinəsindən sonra təyin etdiyi müalicə planı sayəsində qısa müddətdə real nəticə gördüm. Hər mərhələni aydın izah etdiyi üçün çox təşəkkür edirəm.',
        ru: 'Благодаря внимательному подходу доктора Парвин и чёткому плану лечения после трихоскопии я быстро увидела реальный результат.',
        en: 'Thanks to Dr. Parvin’s attentive care and clear treatment plan after trichoscopy, I saw real improvement quickly.',
      },
      source: 'patient_invite',
      reviewedAt: getBakuIsoDate(now, -1),
      isVerified: true,
      isVerifiedVisit: true,
      isPublished: false,
      sortOrder: 99,
      createdAt: addHours(now, -6),
      updatedAt: addHours(now, -6),
    });

    // 5. Blocked Date (10 days from today, scope = 'baku')
    await db
      .delete(blockedDates)
      .where(
        or(eq(blockedDates.reason, DEMO_BLOCKED_REASON), eq(blockedDates.date, blockedDateIso))
      );

    await db.insert(blockedDates).values({
      date: blockedDateIso,
      scope: 'baku',
      reason: DEMO_BLOCKED_REASON,
      createdAt: now,
    });

    // 6. Clinic Settings & Showcase Toggles
    await getOrSeedClinicSettingsRow(db);
    await db
      .update(clinicSettings)
      .set({
        showBeforeAfter: true,
        enableOnlineConsultation: true,
        enablePhotoIntake: true,
        enableSelfCheckTools: true,
        announcementEnabled: false,
        updatedAt: now,
      })
      .where(eq(clinicSettings.id, CLINIC_SETTINGS_SINGLETON_ID));

    // 6b. Editorial Clinic Photo Gallery (6 photos) & Video Reels (4 vertical reels)
    // Clean both current demo IDs and any stale local-path placeholder rows while preserving clinician uploads
    await db
      .delete(clinicMediaItems)
      .where(
        or(
          inArray(clinicMediaItems.id, [...DEMO_MEDIA_IDS]),
          and(
            isNull(clinicMediaItems.mediaAssetId),
            notInArray(clinicMediaItems.id, [...DEMO_MEDIA_IDS])
          )
        )
      );

    for (const item of DEMO_CLINIC_MEDIA) {
      await db.insert(clinicMediaItems).values({
        id: item.id,
        mediaType: item.mediaType,
        category: item.category,
        titleAz: item.titleAz,
        titleRu: item.titleRu,
        titleEn: item.titleEn,
        captionAz: item.captionAz,
        captionRu: item.captionRu,
        captionEn: item.captionEn,
        mediaAssetId: null,
        localImagePath: item.localImagePath,
        videoUrl: item.videoUrl,
        durationLabel: item.durationLabel,
        displayOrder: item.displayOrder,
        isPublished: true,
        createdAt: now,
      });
    }

    // 6c. Real Consented Before/After Clinical Cases (@dermatoloq_dr.parvizdadashov)
    await db
      .delete(beforeAfterCases)
      .where(
        inArray(beforeAfterCases.slug, ['demo-case-acne-scars', 'demo-case-rosacea-vascular'])
      );

    for (const item of DEMO_REAL_BEFORE_AFTER_CASES) {
      const specialtyId = resolveSpecialtyId(item.specialtySlug);
      if (!specialtyId) continue;

      await db
        .insert(beforeAfterCases)
        .values({
          slug: item.slug,
          specialtyId,
          title: item.title,
          clinicalContext: item.clinicalContext,
          sessionsCount: item.sessionsCount,
          beforeImageUrl: item.beforeImageUrl,
          afterImageUrl: item.afterImageUrl,
          patientConsentDocumented: true,
          isPublished: true,
          sortOrder: item.sortOrder,
        })
        .onConflictDoUpdate({
          target: beforeAfterCases.slug,
          set: {
            specialtyId,
            title: item.title,
            clinicalContext: item.clinicalContext,
            sessionsCount: item.sessionsCount,
            beforeImageUrl: item.beforeImageUrl,
            afterImageUrl: item.afterImageUrl,
            patientConsentDocumented: true,
            isPublished: true,
            sortOrder: item.sortOrder,
            updatedAt: now,
          },
        });
    }

    // 6d. Flagship Real Devices (Thulium Laser, Morpheus8 RF, Digital Dermoscopy)
    for (const item of DEMO_FLAGSHIP_DEVICES) {
      await db
        .insert(devices)
        .values({
          slug: item.slug,
          name: item.name,
          manufacturer: item.manufacturer,
          category: item.category,
          summary: item.summary,
          clinicalBenefits: item.clinicalBenefits,
          imageUrl: item.imageUrl,
          isPublished: true,
          sortOrder: item.sortOrder,
        })
        .onConflictDoUpdate({
          target: devices.slug,
          set: {
            name: item.name,
            manufacturer: item.manufacturer,
            category: item.category,
            summary: item.summary,
            clinicalBenefits: item.clinicalBenefits,
            imageUrl: item.imageUrl,
            isPublished: true,
            sortOrder: item.sortOrder,
            updatedAt: now,
          },
        });
    }
    await db.delete(devices).where(
      notInArray(
        devices.slug,
        DEMO_FLAGSHIP_DEVICES.map((d) => d.slug)
      )
    );

    // 6e. Ensure landscape cover photo for dermatologist selection guide (prevents portrait head cropping)
    await db
      .update(articles)
      .set({
        coverImageUrl: '/images/dr-parviz/doctor-desk-consult.jpg',
        updatedAt: now,
      })
      .where(eq(articles.slug, 'dermatoloq-secilerken-nelere-diqqet-edilmelidir'));

    // 7. Print concise Demo Cheat Sheet
    const preservedList =
      preservedRows.length > 0
        ? preservedRows.map((r) => r.referenceCode).join(', ')
        : 'none found';

    console.log('');
    console.log('====================================================================');
    console.log('  DEMO SHOWCASE SEED COMPLETE (Asia/Baku)');
    console.log('====================================================================');
    console.log(`  Today (Baku):          ${todayIso}`);
    console.log(`  Tomorrow (Baku):       ${tomorrowIso}`);
    console.log(`  Blocked Date (Bakı):   ${blockedDateIso} (${DEMO_BLOCKED_REASON})`);
    console.log(`  Preserved Live Refs:   ${preservedList}`);
    console.log(`  Seeded Appointments:   ${DEMO_APPOINTMENTS.length} (PRV-900101 .. PRV-900112)`);
    console.log(
      `  Regional Waitlist:     ${DEMO_WAITLIST_ENTRIES.length} (Lənkəran 2, Gəncə 2, Şəki 1)`
    );
    console.log(`  Pending Review:        Nigar Ə. (5★, verified visit, unpublished)`);
    console.log('  Rate Limit Buckets:    CLEARED');
    console.log(
      '  Clinic Settings:       Before/After=ON, Online=ON, Photo=ON, SelfCheck=ON, Banner=OFF'
    );
    console.log('--------------------------------------------------------------------');
    console.log('  LIVE /status DEMO (Awaiting Tomorrow Confirmation + .ics):');
    console.log(`    Reference Code:      ${statusDemoRef}`);
    console.log(`    Last 4 Phone Digits: ${statusDemoLast4}`);
    console.log('  HIGHLIGHTS IN /clinician:');
    console.log(
      '    • Returning Patient (3 visits + Note + Aftercare): Aynur Məmmədova (PRV-900101 / 900105 / 900110)'
    );
    console.log(
      '    • AI Brief + Lab PDF Summary (Vit D / Ferritin):   Günel İsmayılova (PRV-900107)'
    );
    console.log(
      '    • Tomorrow Confirmed Badge:                        Leyla Kərimova (PRV-900109)'
    );
    console.log(
      '    • Reschedule Request Badge:                        Kamran Əhmədov (PRV-900111)'
    );
    console.log('    • Follow-up Recalls (+3d, +6d):                    PRV-900103, PRV-900105');
    console.log('====================================================================');
    console.log('');
  } finally {
    await closeDb();
  }
}

main().catch((err) => {
  console.error('Demo showcase seed failed:', err);
  process.exit(1);
});
