import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { inArray, notInArray } from 'drizzle-orm';
import { getOrSeedClinicSettingsRow } from '@/modules/site-config';
import { closeDb, getDb, type DrizzleDb } from './client';
import {
  articles,
  beforeAfterCases,
  careerMilestones,
  conditionsProcedures,
  credentials,
  devices,
  generalFaqs,
  mediaAppearances,
  patientReviews,
  practiceLocations,
  regionalVisitDates,
  specialties,
} from './schema';
import type { FaqItem, LocalizedStringArray, LocalizedText } from './types';

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getUpcomingWeekdayDates(
  targetIsoDay: number,
  count: number,
  from: Date = new Date()
): string[] {
  const results: string[] = [];
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  cursor.setUTCDate(cursor.getUTCDate() + 1);

  while (results.length < count) {
    const jsDay = cursor.getUTCDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    if (isoDay === targetIsoDay) {
      results.push(formatIsoDate(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return results;
}

const PILOT_SPECIALTIES: Array<{
  slug: string;
  title: LocalizedText;
  shortSummary: LocalizedText;
  bodyMarkdown: LocalizedText;
  preparationNotes: LocalizedText;
  heroImageUrl: string;
  iconKey: string;
  intakeSchemaSlug: string;
  faqs: FaqItem[];
  sortOrder: number;
}> = [
  {
    slug: 'dermatologiya',
    title: {
      az: 'Dermatologiya',
      ru: 'Дерматология',
      en: 'Dermatology',
    },
    shortSummary: {
      az: 'Dəri, dırnaq və selikli qişa xəstəliklərinin dəqiq diaqnostikası və fərdi müalicəsi.',
      ru: 'Точная диагностика и индивидуальное лечение заболеваний кожи, ногтей и слизистых оболочек.',
      en: 'Accurate diagnosis and tailored care for skin, nail, and mucosal conditions.',
    },
    bodyMarkdown: {
      az: 'Klinik dermatologiya qəbulunda psoriaz (sədəf), atopik dermatit, ekzema, akne (sızanaq), rozasea, göbələk infeksiyaları və allergik dəri reaksiyaları beynəlxalq klinik protokollar əsasında qiymətləndirilir. Rəqəmsal dermatoskopiya və hədəflənmiş laboratoriya müayinələri ilə dəqiq diaqnoz qoyulur, uzunmüddətli remissiya və dəri baryerinin bərpası hədəflənir.',
      ru: 'На приёме клинической дерматологии проводится диагностика и лечение псориаза, атопического дерматита, экземы, акне, розацеа, грибковых и аллергических заболеваний кожи по международным клиническим протоколам с применением цифровой дерматоскопии.',
      en: 'Clinical dermatology consultations cover psoriasis, atopic dermatitis, eczema, acne, rosacea, fungal infections, and allergic dermatoses under international evidence-based guidelines, supported by digital dermoscopy and targeted diagnostics.',
    },
    preparationNotes: {
      az: 'Müayinədən 24 saat əvvəl problemli nahiyəyə rəngli krem və ya kortikosteroid məlhəm çəkməməyiniz, əvvəlki analiz və reseptləri özünüzlə gətirməyiniz tövsiyə olunur.',
      ru: 'За 24 часа до приёма рекомендуется не наносить на очаги окрашивающие средства и гормональные мази; возьмите с собой результаты прежних анализов.',
      en: 'Avoid applying tinted creams or topical steroids to affected areas for 24 hours before your visit, and bring prior lab reports or prescriptions.',
    },
    heroImageUrl: '/images/dr-parviz/doctor-desk-consult.jpg',
    iconKey: 'stethoscope',
    intakeSchemaSlug: 'dermatology-v1',
    sortOrder: 1,
    faqs: [
      {
        question: {
          az: 'İlk dermatoloji müayinə nə qədər davam edir?',
          ru: 'Сколько длится первичный приём дерматолога?',
          en: 'How long does a first dermatology consultation take?',
        },
        answer: {
          az: 'İlkin müayinə adətən 25–30 dəqiqə çəkir; bu müddətdə anamnez toplanır, dəri və dermatoskopik baxış aparılır və yazılı müalicə planı təqdim edilir.',
          ru: 'Первичный приём обычно занимает 25–30 минут: сбор анамнеза, осмотр, при необходимости дерматоскопия и письменный план лечения.',
          en: 'An initial visit typically lasts 25–30 minutes, including clinical history, skin examination, dermoscopy when indicated, and a written treatment plan.',
        },
      },
      {
        question: {
          az: 'Müayinəyə gələrkən əvvəlki analizləri gətirmək vacibdirmi?',
          ru: 'Нужно ли приносить результаты предыдущих анализов?',
          en: 'Should I bring previous laboratory results?',
        },
        answer: {
          az: 'Bəli, son 6–12 ayda verilmiş qan analizləri, biopsiya cavabları və istifadə olunan dərmanların siyahısı diaqnozu sürətləndirir.',
          ru: 'Да, анализы крови, заключения и список применяемых препаратов за последние 6–12 месяцев помогают точнее оценить динамику.',
          en: 'Yes, blood panels, biopsy reports, and a list of medications used in the last 6–12 months help avoid unnecessary repeat testing.',
        },
      },
    ],
  },
  {
    slug: 'trixologiya',
    title: {
      az: 'Trixologiya',
      ru: 'Трихология',
      en: 'Trichology',
    },
    shortSummary: {
      az: 'Saç tökülməsi, baş dərisi xəstəlikləri və follikul sağlamlığının trixoskopik diaqnostikası.',
      ru: 'Трихоскопическая диагностика и лечение выпадения волос и заболеваний кожи головы.',
      en: 'Trichoscopic diagnosis and targeted therapy for hair loss and scalp conditions.',
    },
    bodyMarkdown: {
      az: 'Trixoloji qəbulda androgenetik, diffuz (telogen) və ocaqlı (areata) alopesiyalar, seboreyalı dermatit və baş dərisi iltihabları rəqəmsal trixoskopiya ilə araşdırılır. Müalicə planı daxili metabolik səbəbləri, yerli terapiyanı və tibbi göstəriş olduqda PRP/mezoterapiya protokollarını birləşdirir.',
      ru: 'На трихологическом приёме с помощью цифровой трихоскопии оцениваются андрогенетическая, диффузная и очаговая алопеция, себорейный дерматит и воспалительные заболевания кожи головы.',
      en: 'Trichology evaluations utilize digital trichoscopy to diagnose androgenetic, telogen, and alopecia areata patterns alongside seborrheic dermatitis and inflammatory scalp disorders.',
    },
    preparationNotes: {
      az: 'Trixoskopiya üçün müayinədən 24–48 saat əvvəl saçınızı yuyub sprey, gel və ya yağ tətbiq etməməyiniz məqsədəuyğundur.',
      ru: 'За 24–48 часов до трихоскопии желательно не использовать лаки, гели и масла для волос.',
      en: 'Avoid hair sprays, gels, dry shampoos, or scalp oils for 24–48 hours before trichoscopy.',
    },
    heroImageUrl: '/images/showcase/trichology-hair.jpg',
    iconKey: 'microscope',
    intakeSchemaSlug: 'dermatology-v1',
    sortOrder: 2,
    faqs: [
      {
        question: {
          az: 'Saç tökülməsində trixoskopiya ağrılıdırmı?',
          ru: 'Болезненна ли процедура трихоскопии?',
          en: 'Is trichoscopy painful?',
        },
        answer: {
          az: 'Xeyr, trixoskopiya tamamilə ağrısız və qeyri-invaziv optik müayinədir; saç sıxlığı və follikul vəziyyəti böyüdülmüş görüntüdə qiymətləndirilir.',
          ru: 'Нет, трихоскопия — полностью безболезненный и неинвазивный оптический осмотр кожи головы и фолликулов.',
          en: 'No. Trichoscopy is a completely painless, non-invasive optical examination of scalp density and hair follicles.',
        },
      },
    ],
  },
  {
    slug: 'venerologiya',
    title: {
      az: 'Venerologiya',
      ru: 'Венерология',
      en: 'Venereology',
    },
    shortSummary: {
      az: 'Cinsi yolla keçən infeksiyaların tam məxfilik çərçivəsində dəqiq diaqnostikası və müalicəsi.',
      ru: 'Конфиденциальная диагностика и лечение инфекций, передающихся половым путём.',
      en: 'Strictly confidential diagnosis and guideline-directed management of sexually transmitted infections.',
    },
    bodyMarkdown: {
      az: 'Veneroloji konsultasiyalar tam tibbi sirr və məxfilik prinsipləri ilə aparılır. PZR (PCR) və seroloji müayinələr əsasında bakterial, viral və göbələk mənşəli infeksiyalar dəqiqləşdirilir, ÜST və Avropa (IUSTI) protokollarına uyğun müalicə və tərəfdaş profilaktikası planlaşdırılır.',
      ru: 'Консультации по венерологии проводятся с соблюдением строгой врачебной тайны. Диагностика опирается на ПЦР и серологию, а терапия назначается строго по протоколам ВОЗ и IUSTI.',
      en: 'Venereology consultations are conducted under strict medical confidentiality using validated PCR and serologic panels, with therapies aligned to WHO and IUSTI clinical guidelines.',
    },
    preparationNotes: {
      az: 'PZR yaxma və ya sidik analizi planlaşdırılırsa, müayinədən əvvəl 2–3 saat sidiyə çıxmamaq və özbaşına antibiotik qəbul etməmək tövsiyə olunur.',
      ru: 'Перед ПЦР-диагностикой рекомендуется воздержаться от мочеиспускания в течение 2–3 часов и не принимать антибиотики без назначения.',
      en: 'If PCR testing is anticipated, avoid urinating for 2–3 hours prior and refrain from self-prescribed antibiotics.',
    },
    heroImageUrl: '/images/showcase/clinic-room-real.jpg',
    iconKey: 'shield-check',
    intakeSchemaSlug: 'dermatology-v1',
    sortOrder: 3,
    faqs: [
      {
        question: {
          az: 'Veneroloji müraciətlərdə məxfilik necə qorunur?',
          ru: 'Как обеспечивается конфиденциальность при обращении?',
          en: 'How is patient confidentiality protected?',
        },
        answer: {
          az: 'Bütün qəbul qeydləri və istəyə bağlı ön anket məlumatları şifrələnmiş şəkildə saxlanılır və yalnız həkim baxışı üçün nəzərdə tutulur.',
          ru: 'Все записи приёма и данные предварительной анкеты хранятся в зашифрованном виде и доступны только лечащему врачу.',
          en: 'All consultation records and optional pre-visit intake submissions are encrypted and restricted strictly to the treating physician.',
        },
      },
    ],
  },
  {
    slug: 'dermatocerrahiyye',
    title: {
      az: 'Dermatocərrahiyyə',
      ru: 'Дерматохирургия',
      en: 'Dermatosurgery',
    },
    shortSummary: {
      az: 'Xal, papilloma, ziyil, lipoma və digər dəri törəmələrinin dermatoskopik nəzarətlə təhlükəsiz götürülməsi.',
      ru: 'Безопасное удаление родинок, папиллом, бородавок и новообразований кожи под контролем дерматоскопии.',
      en: 'Dermoscopy-guided surgical and minimally invasive removal of nevi, papillomas, warts, and benign or suspicious skin lesions.',
    },
    bodyMarkdown: {
      az: 'Hər bir dəri törəməsi əvvəlcə rəqəmsal dermatoskopiya ilə qiymətləndirilir. Klinik göstərişə görə radiodalğalı eksiziya, krioterapiya, cərrahi kəsim və zərurət olduqda histopatoloji (biopsiya) yoxlama icra edilir. Məqsəd həm onkoloji təhlükəsizlik, həm də minimal estetik izdir.',
      ru: 'Каждое новообразование предварительно оценивается методом цифровой дерматоскопии. По показаниям выполняется радиоволновое удаление, криодеструкция или хирургическое иссечение с гистологическим исследованием.',
      en: 'Every skin lesion is first evaluated with digital dermoscopy. Depending on clinical indication, radiofrequency excision, cryotherapy, or surgical excision with histopathology is performed to balance oncologic safety and minimal scarring.',
    },
    preparationNotes: {
      az: 'Qan durulaşdırıcı dərmanlar qəbul edirsinizsə və ya keloid çapıq meyliniz varsa, prosedurdan əvvəl həkimə məlumat verin.',
      ru: 'Если вы принимаете антикоагулянты или склонны к келоидным рубцам, обязательно сообщите врачу до процедуры.',
      en: 'Inform the physician before the procedure if you take blood thinners or have a history of keloid scarring.',
    },
    heroImageUrl: '/media/pilot/device-dermoscopy.jpg',
    iconKey: 'scissors',
    intakeSchemaSlug: 'dermatology-v1',
    sortOrder: 4,
    faqs: [
      {
        question: {
          az: 'Götürülən xallar histoloji analizə göndərilirmi?',
          ru: 'Отправляются ли удалённые родинки на гистологию?',
          en: 'Are excised moles sent for histopathology?',
        },
        answer: {
          az: 'Dermatoskopik qiymətləndirmədə şübhəli və ya atipik əlamət görüldükdə bütün cərrahi eksiziya materialı mütləq histopatoloji analizə göndərilir.',
          ru: 'При любых атипичных дерматоскопических признаках удалённый материал в обязательном порядке направляется на гистологическое исследование.',
          en: 'Whenever dermoscopy shows atypical features, excised tissue is routinely submitted for formal histopathological examination.',
        },
      },
    ],
  },
  {
    slug: 'lazer-dermatologiyasi',
    title: {
      az: 'Lazer dermatologiyası',
      ru: 'Лазерная дерматология',
      en: 'Laser Dermatology',
    },
    shortSummary: {
      az: 'Akne izləri, piqment ləkələri, damar ulduzcuqları və çapıqların tibbi lazer sistemləri ilə korreksiyası.',
      ru: 'Коррекция постакне, пигментных пятен, сосудистых сеточек и рубцов на медицинских лазерных системах.',
      en: 'Medical laser treatment of acne scars, hyperpigmentation, vascular lesions, and post-surgical scars.',
    },
    bodyMarkdown: {
      az: 'Lazer dermatologiyası protokolları pasiyentin dəri fototipinə (Fitzpatrick şkalası), çapığın dərinliyinə və mövsümi günəş aktivliyinə uyğun fərdi parametrlərlə seçilir. Fraksional CO2 və damar lazer sistemləri ilə təhlükəsiz müalicə və rahat bərpa təmin edilir.',
      ru: 'Параметры лазерных протоколов подбираются индивидуально с учётом фототипа кожи по Фитцпатрику, глубины рубцов и сезона. Применяются фракционный CO2-лазер и сосудистые системы.',
      en: 'Laser protocols are calibrated to each patient’s Fitzpatrick phototype, scar depth, and seasonal UV exposure using fractional CO2 and vascular laser platforms.',
    },
    preparationNotes: {
      az: 'Lazer prosedurundan ən azı 2 həftə əvvəl solyari və aktiv günəşlənmədən çəkinin, retinoid tərkibli kremləri həkim məsləhəti ilə dayandırın.',
      ru: 'За 2 недели до лазерной процедуры избегайте активного загара и солярия; согласуйте отмену ретиноидов с врачом.',
      en: 'Avoid tanning and direct sun exposure for at least 2 weeks before laser sessions, and review topical retinoids with the physician.',
    },
    heroImageUrl: '/images/dr-parviz/doctor-thulium-laser.jpg',
    iconKey: 'sparkles',
    intakeSchemaSlug: 'dermatology-v1',
    sortOrder: 5,
    faqs: [
      {
        question: {
          az: 'Akne çapıqları üçün neçə lazer seansı tələb olunur?',
          ru: 'Сколько сеансов лазера требуется при рубцах постакне?',
          en: 'How many laser sessions are typically needed for acne scars?',
        },
        answer: {
          az: 'Çapığın növündən və dərinliyindən asılı olaraq adətən 4–6 həftəlik fasilələrlə 2–4 seans planlaşdırılır; dəqiq say müayinədə müəyyən edilir.',
          ru: 'В зависимости от глубины рубцов обычно планируется 2–4 сеанса с интервалом 4–6 недель; точный курс определяется на осмотре.',
          en: 'Depending on scar depth and morphology, 2–4 sessions spaced 4–6 weeks apart are typical, confirmed during consultation.',
        },
      },
    ],
  },
  {
    slug: 'kosmetologiya',
    title: {
      az: 'Kosmetologiya',
      ru: 'Косметология',
      en: 'Cosmetology',
    },
    shortSummary: {
      az: 'Təbii üz ifadəsini qoruyan həkim-dermatoloq nəzarətli inyeksiya və dəri keyfiyyəti prosedurları.',
      ru: 'Инъекционные и уходовые процедуры под контролем врача-дерматолога с сохранением естественной мимики.',
      en: 'Physician-performed aesthetic dermatology focused on natural facial harmony and skin quality.',
    },
    bodyMarkdown: {
      az: 'Tibbi kosmetologiya yanaşmamız süni həcm yaratmadan dəri keyfiyyətini yaxşılaşdırmağa və təbii ifadəni qorumağa əsaslanır. Yalnız sertifikatlı preparatlarla botulinum terapiyası, hialuron dolğuları, PRP plazmaterapiya, biorevitalizasiya və tibbi pilinqlər icra olunur.',
      ru: 'Наш подход в медицинской косметологии направлен на улучшение качества кожи без гиперкоррекции. Применяются сертифицированные препараты для ботулинотерапии, контурной пластики, PRP и биоревитализации.',
      en: 'Our medical cosmetology philosophy prioritizes skin health and natural expression without overcorrection, using certified formulations for neuromodulators, hyaluronic fillers, PRP, biorevitalization, and medical peels.',
    },
    preparationNotes: {
      az: 'İnyeksiya prosedurlarından 48 saat əvvəl spirtli içkilərdən və qeyri-vacib aspirin/NSAID preparatlarından çəkinmək göyərmə riskini azaldır.',
      ru: 'За 48 часов до инъекционных процедур воздержитесь от алкоголя и, по согласованию с врачом, от НПВП для снижения риска синяков.',
      en: 'Avoiding alcohol and non-essential NSAIDs for 48 hours prior to injectable procedures helps minimize bruising.',
    },
    heroImageUrl: '/images/dr-parviz/doctor-morpheus8.jpg',
    iconKey: 'heart-handshake',
    intakeSchemaSlug: 'dermatology-v1',
    sortOrder: 6,
    faqs: [
      {
        question: {
          az: 'Kosmetoloji prosedurlardan sonra iş həyatına nə vaxt qayıtmaq olar?',
          ru: 'Когда можно вернуться к обычной активности после процедур?',
          en: 'When can I return to normal daily activities?',
        },
        answer: {
          az: 'Əksər inyeksiya və biorevitalizasiya prosedurlarından dərhal sonra gündəlik işə qayıtmaq mümkündür; 24–48 saat sauna, intensiv idman və masajdan çəkinmək kifayətdir.',
          ru: 'К повседневной активности обычно можно вернуться в тот же день, соблюдая ограничения по сауне и интенсивным тренировкам в течение 24–48 часов.',
          en: 'Most injectable and biorevitalization procedures allow same-day return to routine work, avoiding sauna and intense exercise for 24–48 hours.',
        },
      },
    ],
  },
];

const PILOT_CONDITIONS: Array<{
  slug: string;
  kind: 'condition' | 'procedure';
  specialtySlug: string;
  categoryKey: string;
  title: LocalizedText;
  summary: LocalizedText;
  searchKeywords: LocalizedStringArray;
  isFeatured: boolean;
  sortOrder: number;
}> = [
  {
    slug: 'psoriaz-sedef',
    kind: 'condition',
    specialtySlug: 'dermatologiya',
    categoryKey: 'inflammatory',
    title: { az: 'Psoriaz (Sədəf xəstəliyi)', ru: 'Псориаз', en: 'Psoriasis' },
    summary: {
      az: 'Xroniki iltihablı dəri xəstəliyi; fərdi yerli, fototerapiya və sistemli müalicə protokolları ilə uzunmüddətli nəzarət.',
      ru: 'Хроническое воспалительное заболевание кожи; долгосрочный контроль с помощью современной наружной и системной терапии.',
      en: 'Chronic inflammatory skin condition managed with tailored topical, phototherapy, and systemic remission protocols.',
    },
    searchKeywords: {
      az: ['sədəf', 'psoriaz', 'qabıqlanma', 'dirsək', 'baş dərisi'],
      ru: ['псориаз', 'шелушение', 'бляшки'],
      en: ['psoriasis', 'plaques', 'scaling'],
    },
    isFeatured: true,
    sortOrder: 1,
  },
  {
    slug: 'ekzema-atopik-dermatit',
    kind: 'condition',
    specialtySlug: 'dermatologiya',
    categoryKey: 'inflammatory',
    title: {
      az: 'Ekzema və Atopik Dermatit',
      ru: 'Экзема и атопический дерматит',
      en: 'Eczema & Atopic Dermatitis',
    },
    summary: {
      az: 'Qaşınma, qızartı və dəri baryerinin zəifləməsi ilə gedən kəskin və xroniki dermatitlərin müalicəsi.',
      ru: 'Лечение острых и хронических дерматитов с восстановлением защитного барьера кожи.',
      en: 'Comprehensive management of itchy, relapsing skin inflammation with structured barrier restoration.',
    },
    searchKeywords: {
      az: ['ekzema', 'atopik', 'dermatit', 'qaşınma', 'allergiya'],
      ru: ['экзема', 'дерматит', 'зуд', 'аллергия'],
      en: ['eczema', 'atopic', 'dermatitis', 'itch'],
    },
    isFeatured: true,
    sortOrder: 2,
  },
  {
    slug: 'akne-sizanaq',
    kind: 'condition',
    specialtySlug: 'dermatologiya',
    categoryKey: 'inflammatory',
    title: { az: 'Akne (Sızanaq) və Postakne', ru: 'Акне и постакне', en: 'Acne & Post-Acne Care' },
    summary: {
      az: 'Yeniyetmə və böyüklərdə komedon, iltihablı və kistik aknenin çapıq qalmadan müalicəsi.',
      ru: 'Лечение комедонального, воспалительного и кистозного акне у подростков и взрослых с профилактикой рубцов.',
      en: 'Medical management of adolescent and adult acne focused on clearing inflammation and preventing scars.',
    },
    searchKeywords: {
      az: ['sızanaq', 'akne', 'səpgi', 'yağlı dəri', 'çapıq'],
      ru: ['акне', 'прыщи', 'угри', 'постакне'],
      en: ['acne', 'pimples', 'breakouts', 'scars'],
    },
    isFeatured: true,
    sortOrder: 3,
  },
  {
    slug: 'rozasea',
    kind: 'condition',
    specialtySlug: 'dermatologiya',
    categoryKey: 'vascular',
    title: { az: 'Rozasea', ru: 'Розацеа', en: 'Rosacea' },
    summary: {
      az: 'Üzdə davamlı qızartı, kapilyar genişlənməsi və həssas dərinin dərman və damar lazeri ilə nəzarəti.',
      ru: 'Контроль стойкого покраснения лица, сосудистых звёздочек и чувствительности кожи.',
      en: 'Targeted medical and vascular laser care for persistent facial redness, flushing, and sensitivity.',
    },
    searchKeywords: {
      az: ['rozasea', 'üz qızartısı', 'kapilyar', 'kuperoz'],
      ru: ['розацеа', 'купероз', 'покраснение'],
      en: ['rosacea', 'flushing', 'redness'],
    },
    isFeatured: false,
    sortOrder: 4,
  },
  {
    slug: 'gobelek-infeksiyalari',
    kind: 'condition',
    specialtySlug: 'dermatologiya',
    categoryKey: 'infectious',
    title: {
      az: 'Dəri və Dırnaq Göbələyi (Onixomikoz)',
      ru: 'Грибковые поражения кожи и ногтей',
      en: 'Skin & Nail Fungal Infections',
    },
    summary: {
      az: 'Mikroskopik təsdiqli dəri və dırnaq mikozlarının hədəflənmiş antifunqal müalicəsi.',
      ru: 'Лабораторно подтверждённое лечение микозов кожи и онихомикоза ногтей.',
      en: 'Microscopy-confirmed antifungal protocols for dermatophytosis and nail onychomycosis.',
    },
    searchKeywords: {
      az: ['göbələk', 'mikoz', 'dırnaq', 'onixomikoz'],
      ru: ['грибок', 'микоз', 'онихомикоз', 'ногти'],
      en: ['fungus', 'onychomycosis', 'mycosis', 'nails'],
    },
    isFeatured: false,
    sortOrder: 5,
  },
  {
    slug: 'androgenetik-alopesiya',
    kind: 'condition',
    specialtySlug: 'trixologiya',
    categoryKey: 'hair',
    title: {
      az: 'Androgenetik və Diffuz Saç Tökülməsi',
      ru: 'Андрогенетическая и диффузная алопеция',
      en: 'Androgenetic & Diffuse Hair Loss',
    },
    summary: {
      az: 'Kişi və qadın tipli saç seyrəkləşməsinin trixoskopiya ilə erkən mərhələdə diaqnostikası və bərpası.',
      ru: 'Ранняя трихоскопическая диагностика и терапия мужского и женского поредения волос.',
      en: 'Early trichoscopic staging and evidence-based stabilization of male and female pattern hair loss.',
    },
    searchKeywords: {
      az: ['saç tökülməsi', 'alopesiya', 'keçəllik', 'seyrəkləşmə'],
      ru: ['выпадение волос', 'алопеция', 'облысение'],
      en: ['hair loss', 'alopecia', 'thinning'],
    },
    isFeatured: true,
    sortOrder: 6,
  },
  {
    slug: 'seboreyali-dermatit',
    kind: 'condition',
    specialtySlug: 'trixologiya',
    categoryKey: 'hair',
    title: {
      az: 'Baş Dərisinin Seboreyalı Dermatiti',
      ru: 'Себорейный дерматит кожи головы',
      en: 'Scalp Seborrheic Dermatitis',
    },
    summary: {
      az: 'Davamlı kəpək, yağlanma və baş dərisi qaşınmasının tibbi şampun və yerli protokollarla nəzarəti.',
      ru: 'Контроль стойкой перхоти, зуда и воспаления кожи головы.',
      en: 'Medical scalp regimens for persistent flaking, itching, and seborrheic flares.',
    },
    searchKeywords: {
      az: ['kəpək', 'seboreya', 'baş dərisi', 'qaşınma'],
      ru: ['перхоть', 'себорея', 'зуд головы'],
      en: ['dandruff', 'seborrheic', 'scalp'],
    },
    isFeatured: false,
    sortOrder: 7,
  },
  {
    slug: 'cinsi-yolla-kecen-infeksiyalar',
    kind: 'condition',
    specialtySlug: 'venerologiya',
    categoryKey: 'venereology',
    title: {
      az: 'Cinsi Yolla Keçən İnfeksiyalar (CYKİ)',
      ru: 'Инфекции, передающиеся половым путём (ИППП)',
      en: 'Sexually Transmitted Infections (STIs)',
    },
    summary: {
      az: 'Tam məxfiliklə PZR paneli, diaqnostika, protokol əsaslı müalicə və nəzarət müayinəsi.',
      ru: 'Конфиденциальная ПЦР-диагностика, лечение по международным стандартам и контрольное обследование.',
      en: 'Confidential PCR screening, guideline-concordant therapy, and test-of-cure follow-up.',
    },
    searchKeywords: {
      az: ['venerologiya', 'infeksiya', 'zöhrəvi', 'cyki', 'pzr'],
      ru: ['иппп', 'зппп', 'венеролог', 'пцр'],
      en: ['sti', 'std', 'venereology', 'pcr'],
    },
    isFeatured: true,
    sortOrder: 8,
  },
  {
    slug: 'xal-ve-deri-toremeleri',
    kind: 'condition',
    specialtySlug: 'dermatocerrahiyye',
    categoryKey: 'surgical',
    title: {
      az: 'Xallar (Nevuslar), Papilloma və Ziyillər',
      ru: 'Родинки (невусы), папилломы и бородавки',
      en: 'Moles (Nevi), Papillomas & Warts',
    },
    summary: {
      az: 'Xoşxassəli və atipik dəri törəmələrinin rəqəmsal dermatoskopik xəritələnməsi və təhlükəsiz müalicəsi.',
      ru: 'Цифровое дерматоскопическое картирование и безопасное удаление доброкачественных и атипичных образований.',
      en: 'Digital dermoscopic assessment and safe removal of benign, viral, or atypical skin lesions.',
    },
    searchKeywords: {
      az: ['xal', 'nevus', 'papilloma', 'ziyil', 'törəmə'],
      ru: ['родинка', 'невус', 'папиллома', 'бородавка'],
      en: ['mole', 'nevus', 'papilloma', 'wart'],
    },
    isFeatured: true,
    sortOrder: 9,
  },
  {
    slug: 'vitiliqo-alaca',
    kind: 'condition',
    specialtySlug: 'dermatologiya',
    categoryKey: 'pigment',
    title: {
      az: 'Vitiliqo (Alaca xəstəliyi)',
      ru: 'Витилиго',
      en: 'Vitiligo',
    },
    summary: {
      az: 'Dəridə piqment itkisi ilə gedən xroniki vəziyyətin fototerapiya və yerli immunmoduləedici protokollarla nəzarəti.',
      ru: 'Контроль очагов депигментации с помощью фототерапии и современных наружных иммуномодулирующих протоколов.',
      en: 'Targeted management of localized or generalized depigmentation using phototherapy and topical immunomodulators.',
    },
    searchKeywords: {
      az: ['vitiliqo', 'alaca', 'ağ ləkə', 'piqment itkisi'],
      ru: ['витилиго', 'белые пятна', 'депигментация'],
      en: ['vitiligo', 'depigmentation', 'white patches'],
    },
    isFeatured: false,
    sortOrder: 10,
  },
  {
    slug: 'reqemsal-dermatoskopiya',
    kind: 'procedure',
    specialtySlug: 'dermatologiya',
    categoryKey: 'diagnostics',
    title: {
      az: 'Rəqəmsal Dermatoskopiya',
      ru: 'Цифровая дерматоскопия',
      en: 'Digital Dermoscopy',
    },
    summary: {
      az: 'Xalların və dəri törəmələrinin yüksək böyütmədə ağrısız müayinəsi və illik müqayisəli izlənməsi.',
      ru: 'Безболезненный оптический осмотр новообразований с высоким увеличением и сохранением снимков для динамики.',
      en: 'High-magnification, non-invasive optical evaluation and longitudinal mapping of pigmented lesions.',
    },
    searchKeywords: {
      az: ['dermatoskopiya', 'xal yoxlanması', 'diaqnostika'],
      ru: ['дерматоскопия', 'проверка родинок'],
      en: ['dermoscopy', 'mole check', 'mapping'],
    },
    isFeatured: true,
    sortOrder: 11,
  },
  {
    slug: 'radiodalgali-eksiziya',
    kind: 'procedure',
    specialtySlug: 'dermatocerrahiyye',
    categoryKey: 'surgical',
    title: {
      az: 'Radiodalğalı və Cərrahi Eksiziya',
      ru: 'Радиоволновое и хирургическое удаление',
      en: 'Radiofrequency & Surgical Excision',
    },
    summary: {
      az: 'Yerli anesteziya altında minimal travma ilə törəmələrin götürülməsi və zərurətdə histoloji analiz.',
      ru: 'Атравматичное удаление образований под местной анестезией с гистологией по показаниям.',
      en: 'Precision lesion excision under local anesthesia with minimal thermal trauma and histopathology when indicated.',
    },
    searchKeywords: {
      az: ['eksiziya', 'xal götürülməsi', 'radiodalğa', 'biopsiya'],
      ru: ['удаление', 'радиоволновой', 'иссечение', 'биопсия'],
      en: ['excision', 'removal', 'radiofrequency', 'biopsy'],
    },
    isFeatured: true,
    sortOrder: 12,
  },
  {
    slug: 'krioterapiya',
    kind: 'procedure',
    specialtySlug: 'dermatocerrahiyye',
    categoryKey: 'surgical',
    title: {
      az: 'Krioterapiya (Maye Azot)',
      ru: 'Криотерапия (жидкий азот)',
      en: 'Cryotherapy (Liquid Nitrogen)',
    },
    summary: {
      az: 'Viral ziyillər, aktinik keratoz və seçilmiş törəmələrin idarə olunan soyuq tətbiqi ilə aradan qaldırılması.',
      ru: 'Удаление вирусных бородавок и актинических кератозов контролируемым воздействием жидкого азота.',
      en: 'Controlled liquid nitrogen treatment for viral warts, actinic keratoses, and selected benign lesions.',
    },
    searchKeywords: {
      az: ['krioterapiya', 'azot', 'ziyil', 'keratoz'],
      ru: ['криотерапия', 'азот', 'криодеструкция'],
      en: ['cryotherapy', 'liquid nitrogen', 'warts'],
    },
    isFeatured: false,
    sortOrder: 13,
  },
  {
    slug: 'fraksional-co2-lazer',
    kind: 'procedure',
    specialtySlug: 'lazer-dermatologiyasi',
    categoryKey: 'laser',
    title: {
      az: 'Fraksional CO2 Lazer Yenilənməsi',
      ru: 'Фракционное CO2-лазерное омоложение и шлифовка',
      en: 'Fractional CO2 Laser Resurfacing',
    },
    summary: {
      az: 'Akne çapıqları, cərrahi izlər və dəri teksturasının kollagen stimulyasiyası ilə hamarlaşdırılması.',
      ru: 'Выравнивание рубцов постакне, шрамов и текстуры кожи за счёт ремоделирования коллагена.',
      en: 'Targeted collagen remodeling for acne scars, surgical scars, and uneven skin texture.',
    },
    searchKeywords: {
      az: ['co2', 'fraksional lazer', 'çapıq', 'iz', 'postakne'],
      ru: ['со2', 'фракционный лазер', 'шлифовка', 'рубцы'],
      en: ['co2 laser', 'fractional', 'resurfacing', 'scars'],
    },
    isFeatured: true,
    sortOrder: 14,
  },
  {
    slug: 'damar-ve-piqment-lazeri',
    kind: 'procedure',
    specialtySlug: 'lazer-dermatologiyasi',
    categoryKey: 'laser',
    title: {
      az: 'Damar və Piqment Lazer Terapiyası',
      ru: 'Лазерное удаление сосудов и пигментации',
      en: 'Vascular & Pigment Laser Therapy',
    },
    summary: {
      az: 'Üzdə kapilyar ulduzcuqlar, rozasea qızartısı və günəş piqmentasiyasının selektiv lazerlə işlənməsi.',
      ru: 'Селективная лазерная коррекция телеангиэктазий, розацеа и гиперпигментации.',
      en: 'Selective laser targeting of facial telangiectasias, rosacea erythema, and sun-induced pigmentation.',
    },
    searchKeywords: {
      az: ['damar lazeri', 'ləkə', 'piqment', 'kapilyar'],
      ru: ['сосуды', 'пигментация', 'лазер'],
      en: ['vascular laser', 'pigment', 'melasma', 'spots'],
    },
    isFeatured: true,
    sortOrder: 15,
  },
  {
    slug: 'botulinum-terapiyasi',
    kind: 'procedure',
    specialtySlug: 'kosmetologiya',
    categoryKey: 'aesthetic',
    title: {
      az: 'Botulinum Terapiyası (Mimik Qırışlar və Hiperhidroz)',
      ru: 'Ботулинотерапия (мимические морщины и гипергидроз)',
      en: 'Botulinum Therapy (Expression Lines & Hyperhidrosis)',
    },
    summary: {
      az: 'Alın və gözətrafı mimik qırışların təbii görünüşlü korreksiyası, eləcə də həddindən artıq tərləmənin tibbi müalicəsi.',
      ru: 'Естественная коррекция мимических морщин и медицинское лечение локального гипергидроза.',
      en: 'Conservative neuromodulator dosing for natural wrinkle softening and medical treatment of focal hyperhidrosis.',
    },
    searchKeywords: {
      az: ['botoks', 'botulinum', 'qırış', 'tərləmə', 'hiperhidroz'],
      ru: ['ботокс', 'ботулинотерапия', 'морщины', 'гипергидроз'],
      en: ['botox', 'botulinum', 'wrinkles', 'hyperhidrosis'],
    },
    isFeatured: true,
    sortOrder: 16,
  },
  {
    slug: 'prp-plazmaterapiya',
    kind: 'procedure',
    specialtySlug: 'trixologiya',
    categoryKey: 'hair',
    title: {
      az: 'PRP Plazmaterapiya (Saç və Dəri)',
      ru: 'PRP-терапия (волосы и кожа)',
      en: 'PRP Therapy (Scalp & Skin)',
    },
    summary: {
      az: 'Pasiyentin öz trombositlə zəngin plazması ilə saç follikullarının gücləndirilməsi və dəri bərpası.',
      ru: 'Стимуляция волосяных фолликулов и регенерация кожи собственной плазмой, обогащённой тромбоцитами.',
      en: 'Autologous platelet-rich plasma protocols supporting hair follicle density and dermal regeneration.',
    },
    searchKeywords: {
      az: ['prp', 'plazmaterapiya', 'saç', 'bərpa'],
      ru: ['прп', 'плазмотерапия', 'волосы'],
      en: ['prp', 'platelet', 'hair', 'rejuvenation'],
    },
    isFeatured: true,
    sortOrder: 17,
  },
  {
    slug: 'mezoterapiya-biorevitalizasiya',
    kind: 'procedure',
    specialtySlug: 'kosmetologiya',
    categoryKey: 'aesthetic',
    title: {
      az: 'Mezoterapiya və Biorevitalizasiya',
      ru: 'Мезотерапия и биоревитализация',
      en: 'Mesotherapy & Biorevitalization',
    },
    summary: {
      az: 'Susuzlaşmış və elastikliyini itirmiş dərinin hialuron turşusu və vitamin kompleksləri ilə dərin nəmləndirilməsi.',
      ru: 'Глубокое увлажнение и восстановление тонуса кожи препаратами гиалуроновой кислоты и аминокислот.',
      en: 'Targeted intradermal hydration and micro-nutrition with medical-grade hyaluronic acid complexes.',
    },
    searchKeywords: {
      az: ['mezoterapiya', 'biorevitalizasiya', 'hialuron', 'nəmləndirmə'],
      ru: ['мезотерапия', 'биоревитализация', 'гиалуроновая'],
      en: ['mesotherapy', 'biorevitalization', 'hyaluronic'],
    },
    isFeatured: false,
    sortOrder: 18,
  },
  {
    slug: 'tibbi-pilinq',
    kind: 'procedure',
    specialtySlug: 'kosmetologiya',
    categoryKey: 'aesthetic',
    title: {
      az: 'Tibbi Kimyəvi Pilinqlər',
      ru: 'Медицинские химические пилинги',
      en: 'Medical Chemical Peels',
    },
    summary: {
      az: 'Akne izləri, səthi piqmentasiya və qeyri-bərabər dəri tonunun dermatoloq nəzarətli yenilənməsi.',
      ru: 'Контролируемое обновление кожи при постакне, поверхностной пигментации и неровном тоне.',
      en: 'Physician-supervised chemical resurfacing for post-acne marks, dull tone, and superficial dyschromia.',
    },
    searchKeywords: {
      az: ['pilinq', 'kimyəvi pilinq', 'ləkə', 'dəri yenilənməsi'],
      ru: ['пилинг', 'химический пилинг', 'пятна'],
      en: ['peel', 'chemical peel', 'resurfacing'],
    },
    isFeatured: false,
    sortOrder: 19,
  },
];

const PILOT_DEVICES = [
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

const PILOT_MILESTONES = [
  {
    slug: 'amu-diploma-2010',
    yearStart: 2010,
    yearEnd: 2010,
    roleTitle: {
      az: 'Müalicə-Profilaktika fakültəsi (Fərqlənmə Diplomu)',
      ru: 'Лечебно-профилактический факультет (диплом с отличием)',
      en: 'Faculty of Preventive Medicine — MD (Graduated with Honors)',
    },
    organization: {
      az: 'Azərbaycan Tibb Universiteti',
      ru: 'Азербайджанский Медицинский Университет',
      en: 'Azerbaijan Medical University',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Fundamental tibb təhsilini fərqlənmə diplomu ilə bitirmişdir.',
      ru: 'Окончил с отличием базовое высшее медицинское образование.',
      en: 'Completed undergraduate medical education with honors distinction.',
    },
    sortOrder: 1,
  },
  {
    slug: 'dermatovenerology-internship-2010',
    yearStart: 2010,
    yearEnd: 2011,
    roleTitle: {
      az: 'Dermatovenerologiya üzrə internatura',
      ru: 'Интернатура по дерматовенерологии',
      en: 'Internship in Dermatology & Venereology',
    },
    organization: {
      az: 'Klinik Dermatovenerologiya Bazası',
      ru: 'Клиническая база дерматовенерологии',
      en: 'Clinical Dermatology & Venereology Teaching Center',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Dəri və zöhrəvi xəstəliklərin diaqnostika və müalicəsi üzrə ixtisaslaşmış internatura.',
      ru: 'Специализированная интернатура по диагностике и лечению кожных и венерических заболеваний.',
      en: 'Postgraduate clinical internship focused on dermatological and venereological care.',
    },
    sortOrder: 2,
  },
  {
    slug: 'national-army-medical-chief-2011',
    yearStart: 2011,
    yearEnd: 2013,
    roleTitle: {
      az: 'Tibb xidməti rəisi — N saylı hərbi hissə',
      ru: 'Начальник медицинской службы — воинская часть N',
      en: 'Chief of Medical Services — Military Unit N',
    },
    organization: {
      az: 'Azərbaycan Milli Ordusu',
      ru: 'Национальная Армия Азербайджана',
      en: 'Azerbaijan National Army',
    },
    location: { az: 'Azərbaycan', ru: 'Азербайджан', en: 'Azerbaijan' },
    description: {
      az: 'Hərbi tibbi xidmətin təşkili, profilaktik müayinələr və təcili tibbi nəzarət.',
      ru: 'Организация медицинской службы, профилактических осмотров и клинического наблюдения.',
      en: 'Led unit medical operations, preventive clinical screening, and primary medical care.',
    },
    sortOrder: 3,
  },
  {
    slug: 'turkey-dermatology-fellowship-2013',
    yearStart: 2013,
    yearEnd: 2016,
    roleTitle: {
      az: 'Dermatologiya və dermatokosmetologiya üzrə ixtisasartırma kursları',
      ru: 'Курсы повышения квалификации по дерматологии и дерматокосметологии',
      en: 'Advanced Postgraduate Training in Dermatology & Dermato-Cosmetology',
    },
    organization: {
      az: 'Türkiyə Klinik Təlim Mərkəzləri',
      ru: 'Клинические учебные центры Турции',
      en: 'Turkish Clinical Dermatology Training Centers',
    },
    location: { az: 'Türkiyə', ru: 'Турция', en: 'Türkiye' },
    description: {
      az: 'Müasir klinik dermatologiya, dermatoskopiya, lazer və tibbi kosmetologiya protokolları üzrə təlimlər.',
      ru: 'Углублённая подготовка по клинической дерматологии, дерматоскопии, лазерным и инъекционным методам.',
      en: 'Intensive clinical fellowships in dermoscopy, laser dermatology, and medical cosmetology.',
    },
    sortOrder: 4,
  },
  {
    slug: 'international-sos-2016',
    yearStart: 2016,
    yearEnd: 2019,
    roleTitle: {
      az: 'Dermatoveneroloq',
      ru: 'Врач-дерматовенеролог',
      en: 'Consultant Dermatovenerologist',
    },
    organization: {
      az: 'International SOS',
      ru: 'International SOS',
      en: 'International SOS',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Beynəlxalq korporativ tibbi standartlar əsasında dermatoloji konsultasiya və müalicə.',
      ru: 'Дерматологические консультации и лечение в соответствии с международными корпоративными стандартами.',
      en: 'Delivered dermatology consultations adhering to international corporate healthcare protocols.',
    },
    sortOrder: 5,
  },
  {
    slug: 'bp-uk-dermatovenerologist-2019',
    yearStart: 2019,
    yearEnd: 2020,
    roleTitle: {
      az: 'Dermatoveneroloq',
      ru: 'Врач-дерматовенеролог',
      en: 'Specialist Dermatovenerologist',
    },
    organization: {
      az: 'BP (İngiltərə)',
      ru: 'BP (Великобритания)',
      en: 'BP (United Kingdom)',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Yerli və əcnəbi əməkdaşlar üçün ixtisaslaşmış dermatoveneroloji tibbi xidmət.',
      ru: 'Специализированная дерматовенерологическая помощь для локальных и международных сотрудников.',
      en: 'Provided specialist dermatological care for domestic and expatriate personnel.',
    },
    sortOrder: 6,
  },
  {
    slug: 'saipem-italy-dermatovenerologist-2020',
    yearStart: 2020,
    yearEnd: 2021,
    roleTitle: {
      az: 'Dermatoveneroloq',
      ru: 'Врач-дерматовенеролог',
      en: 'Specialist Dermatovenerologist',
    },
    organization: {
      az: 'Saipem (İtaliya)',
      ru: 'Saipem (Италия)',
      en: 'Saipem (Italy)',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Beynəlxalq enerji sektorunun tibbi bölməsində dermatoloji müayinə və profilaktika.',
      ru: 'Дерматологические осмотры и профилактика в медицинской службе международного проекта.',
      en: 'Clinical dermatology evaluations and preventive skin care within international operations.',
    },
    sortOrder: 7,
  },
  {
    slug: 'olimp-paramed-2021',
    yearStart: 2021,
    yearEnd: 2023,
    roleTitle: {
      az: 'Dermatoveneroloq',
      ru: 'Врач-дерматовенеролог',
      en: 'Dermatovenerologist & Laser Specialist',
    },
    organization: {
      az: 'Olimp Hospital & Paramed Lazer Klinikası',
      ru: 'Olimp Hospital и лазерная клиника Paramed',
      en: 'Olimp Hospital & Paramed Laser Clinic',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Klinik dermatologiya, dermatocərrahiyyə və müasir tibbi lazer prosedurlarının icrası.',
      ru: 'Клиническая дерматология, дерматохирургия и проведение современных лазерных процедур.',
      en: 'Combined clinical dermatology, minor dermatosurgery, and medical laser interventions.',
    },
    sortOrder: 8,
  },
  {
    slug: 'melhem-hospital-2023',
    yearStart: 2023,
    yearEnd: null,
    roleTitle: {
      az: 'Həkim Dermatoveneroloq',
      ru: 'Врач-дерматовенеролог',
      en: 'Attending Dermatovenerologist',
    },
    organization: {
      az: 'Məlhəm Beynəlxalq Hospital',
      ru: 'Международный Госпиталь Məlhəm',
      en: 'Məlhəm International Hospital',
    },
    location: {
      az: 'Bakı və Regional Qəbullar',
      ru: 'Баку и региональные приёмы',
      en: 'Baku & Regional Visits',
    },
    description: {
      az: 'Həftəiçi Bakıda əsas hospital qəbulu, həftəsonları isə Lənkəran, Şəki, Gəncə və Salyanda regional pasiyent qəbulları.',
      ru: 'Приём в Баку по будням и выездные консультации в Лянкяране, Шеки, Гяндже и Сальяне по выходным.',
      en: 'Weekday hospital practice in Baku alongside weekend regional consultations in Lənkəran, Şəki, Gəncə, and Salyan.',
    },
    sortOrder: 9,
  },
  {
    slug: 'cohre-estetik-2025',
    yearStart: 2025,
    yearEnd: null,
    roleTitle: {
      az: 'Dermatokosmetoloq',
      ru: 'Дерматокосметолог',
      en: 'Dermato-Cosmetologist',
    },
    organization: {
      az: 'Çöhrə Estetik Klinikası',
      ru: 'Эстетическая клиника Çöhrə',
      en: 'Çöhrə Aesthetic Clinic',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Həkim nəzarətli estetik dermatologiya, lazer korreksiyası və dəri keyfiyyəti protokolları.',
      ru: 'Врачебная эстетическая дерматология, лазерная коррекция и протоколы восстановления качества кожи.',
      en: 'Physician-supervised aesthetic dermatology, laser resurfacing, and skin quality protocols.',
    },
    sortOrder: 10,
  },
];

const PILOT_CREDENTIALS = [
  {
    slug: 'eadv-membership',
    kind: 'membership' as const,
    title: {
      az: 'Avropa Dermatologiya və Venerologiya Akademiyası (EADV) Üzvlüyü',
      ru: 'Членство в Европейской академии дерматологии и венерологии (EADV)',
      en: 'European Academy of Dermatology and Venereology (EADV) Member',
    },
    institution: { az: 'EADV', ru: 'EADV', en: 'EADV' },
    country: 'Europe',
    year: 2022,
    imageUrl: '/media/pilot/credential-eadv.jpg',
    isFeatured: true,
    sortOrder: 1,
  },
  {
    slug: 'ids-dermoscopy-certificate',
    kind: 'certificate' as const,
    title: {
      az: 'Rəqəmsal Dermatoskopiya və Dəri Törəmələrinin Diaqnostikası Sertifikatı',
      ru: 'Сертификат по цифровой дерматоскопии и диагностике новообразований',
      en: 'Certificate in Digital Dermoscopy & Pigmented Lesion Evaluation',
    },
    institution: {
      az: 'Beynəlxalq Dermatoskopiya Cəmiyyəti (IDS)',
      ru: 'Международное общество дерматоскопии (IDS)',
      en: 'International Dermoscopy Society (IDS)',
    },
    country: 'Austria',
    year: 2023,
    imageUrl: '/media/pilot/credential-dermoscopy.jpg',
    isFeatured: true,
    sortOrder: 2,
  },
  {
    slug: 'international-trichology-congress',
    kind: 'congress' as const,
    title: {
      az: 'Beynəlxalq Trixologiya və Saç Bərpası Konqresi',
      ru: 'Международный конгресс по трихологии и восстановлению волос',
      en: 'International Congress of Clinical Trichology',
    },
    institution: {
      az: 'Avropa Saç Araşdırmaları Cəmiyyəti',
      ru: 'Европейское общество исследования волос',
      en: 'European Hair Research Society',
    },
    country: 'Germany',
    year: 2024,
    imageUrl: '/media/pilot/credential-trichology.jpg',
    isFeatured: true,
    sortOrder: 3,
  },
  {
    slug: 'laser-dermatology-diploma',
    kind: 'certificate' as const,
    title: {
      az: 'Tibbi Lazer Sistemləri və Təhlükəsizlik Protokolları Sertifikatı',
      ru: 'Сертификат по медицинским лазерным системам и безопасности',
      en: 'Certification in Medical Laser Systems & Clinical Safety',
    },
    institution: {
      az: 'Avropa Lazer Dermatologiyası Cəmiyyəti',
      ru: 'Европейское общество лазерной дерматологии',
      en: 'European Society for Lasers and Energy-Based Devices',
    },
    country: 'France',
    year: 2025,
    imageUrl: '/media/pilot/credential-laser.jpg',
    isFeatured: false,
    sortOrder: 4,
  },
];

// Pilot demo reviews — replace with verified clinic Google reviews before public launch
const PILOT_DEMO_REVIEWS = [
  {
    slug: 'demo-review-1',
    authorDisplayName: 'Nigar M.',
    specialtySlug: 'dermatologiya',
    rating: 5,
    quote: {
      az: 'Uzun müddət davam edən rozasea və həssaslıq problemim üçün həddindən artıq dərman yazılmadan aydın, addım-addım müalicə planı verildi. İkinci aydan etibarən nəzərəçarpacaq sakitləşmə oldu.',
      ru: 'По поводу длительной розацеа получила понятный, поэтапный план лечения без лишних назначений. Уже со второго месяца кожа заметно успокоилась.',
      en: 'For long-standing rosacea, I received a clear, measured step-by-step plan without unnecessary prescriptions. Noticeable calm by the second month.',
    },
    source: 'google',
    reviewedAt: '2026-09-14',
    sortOrder: 1,
  },
  {
    slug: 'demo-review-2',
    authorDisplayName: 'Elvin H.',
    specialtySlug: 'trixologiya',
    rating: 5,
    quote: {
      az: 'Trixoskopiya zamanı hər mərhələni ekranda izah etdi, real gözləntiləri açıq şəkildə bildirdi. Sistemli yanaşma və sakit ünsiyyət çox güvən verdi.',
      ru: 'Во время трихоскопии врач подробно объяснил картину на экране и честно обозначил реальные сроки результата. Очень спокойный и профессиональный подход.',
      en: 'During trichoscopy every detail was explained clearly on screen with realistic expectations. Calm, structured clinical care.',
    },
    source: 'google',
    reviewedAt: '2026-10-03',
    sortOrder: 2,
  },
  {
    slug: 'demo-review-3',
    authorDisplayName: 'Aysel K.',
    specialtySlug: 'dermatocerrahiyye',
    rating: 5,
    quote: {
      az: 'Əvvəlcə bütün xallarımı rəqəmsal dermatoskopiya ilə yoxladı, yalnız göstəriş olan törəməni ağrısız şəkildə götürdü. Sağalma prosesi problemsiz keçdi.',
      ru: 'Сначала все родинки проверили цифровой дерматоскопией и безболезненно удалили только то образование, по которому были показания. Заживление прошло идеально.',
      en: 'All moles were checked via digital dermoscopy first, and only the indicated lesion was removed painlessly with smooth healing.',
    },
    source: 'clinic_verified',
    reviewedAt: '2026-10-28',
    sortOrder: 3,
  },
];

// Real consented Before/After clinical cases from @dermatoloq_dr.parvizdadashov
const PILOT_DEMO_CASES = [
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
    patientConsentDocumented: true,
    isPublished: true,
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
    patientConsentDocumented: true,
    isPublished: true,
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
    patientConsentDocumented: true,
    isPublished: true,
    sortOrder: 3,
  },
];

const PILOT_ARTICLES = [
  {
    slug: 'gunes-lekesi-olanlar-ucun-vacib-melumatlar',
    specialtySlug: 'lazer-dermatologiyasi',
    title: {
      az: 'Günəş ləkəsi olanlar üçün vacib məlumatlar',
      ru: 'Важная информация для пациентов с солнечной пигментацией',
      en: 'Essential Clinical Guide for Patients with Sun Spots and Melasma',
    },
    excerpt: {
      az: 'Melanin və melazmanın yaranma səbəbləri, ləkə növləri, düzgün SPF qorunması və qış aylarında tətbiq olunan müasir lazer və dəri müalicə üsulları.',
      ru: 'Причины мелазмы и солнечных пятен, виды пигментации, правила фотозащиты и современные методы лечения в осенне-зимний период.',
      en: 'Understanding melanin, melasma triggers, photoprotection rules, and evidence-based winter laser and medical therapies.',
    },
    bodyMarkdown: {
      az: 'Dərimizə rəng verən əsas piqment **melanin** adlanır. Melanin miqdarının müəyyən nahiyələrdə normadan artıq toplanması nəticəsində dəridə qəhvəyi və ya tünd rəngli ləkələr yaranır. Xüsusilə 30-lu yaşlarda və qadınlarda estrogen hormonunun təsiri ilə daha sıx müşahidə olunan **melazma** yay aylarında günəş şüalarının tətikləyici rolu ilə daha da tündləşir.\n\n### Günəş ləkələrinin əsas səbəbləri\n- **Genetik meyl** və dəri fototipi\n- **Günəş işığı (UV şüalanma)** və qorunmasız açıq hava məruzqalması\n- **Hormonal dəyişikliklər:** hamiləlik dövrü və hormon müalicələri\n- **Yaşlanma prosesi** və dəri baryerinin zəifləməsi\n- **Bəzi dərman vasitələri** (fotohəssaslıq yaradan preparatlar)\n- **Şüursuz kosmetik vasitələr və nəzarətsiz pilinqlər**\n- **Dəri infeksiyaları** və iltihab sonrası hiperpiqmentasiya\n\n### Ən çox rast gəlinən ləkə növləri\n- **Melazma:** Əksər hallarda yanaqlarda, alında və üst dodaq üzərində simmetrik yayılan ləkələr.\n- **Xloazma:** Hamiləlik və hormonal dəyişikliklərlə əlaqəli piqmentasiya.\n- **Lentigo:** Günəşə uzunmüddətli məruzqalma və yaşla bağlı yaranan dəqiq sərhədli günəş ləkələri.\n- **Çillər:** İrsi meylli, günəşlə tündləşən xırda səthi piqment ocaqları.\n\n### Qorunma yolları\n- İlin bütün fəsillərində **SPF 30+** geniş spektrli günəşdən qoruyucu krem istifadə edin və açıq havada hər **2 saatdan bir** yeniləyin.\n- Solaryumdan tamamilə uzaq durun.\n- Günəşə çıxmazdan əvvəl dəriyə ətir, spirtli tonik və ya fotosensitiv kosmetika çəkməyin.\n- Lazer və ya pilinq prosedurlarından sonra həkimin təyin etdiyi bərpaedici və qoruyucu rejimə ciddi əməl edin.\n\n### Müalicə zamanı və müasir üsullar\nPiqment ləkələrinin aktiv müalicəsi üçün ən uyğun dövr **payız və qış aylarıdır**. Dərinin və ləkənin dərinliyindən asılı olaraq klinikamızda fərdi və ya kombinə olunmuş terapiya planlaşdırılır:\n- **Mezoterapiya və PRP** (dərinin bərpası və piqment sintezinin tənzimlənməsi)\n- **Həkim nəzarətli rəngaçıcı kremlər** və tibbi pilinqlər\n- **Krioterapiya** (seçilmiş səthi lentigo ocaqlarında)\n- **Lazer sistemləri:** Fraksional CO2 lazer, IPL, Q-Switched Nd:YAG və KTP lazer texnologiyaları',
      ru: 'Основной пигмент, определяющий оттенок кожи, называется **меланином**. При избыточном локальном накоплении меланина формируются пигментные пятна. **Мелазма**, особенно часто встречающаяся у женщин в возрасте около 30 лет на фоне влияния эстрогенов, заметно темнеет летом под воздействием ультрафиолета.\n\n### Основные причины пигментации\n- **Генетическая предрасположенность** и фототип кожи\n- **Ультрафиолетовое излучение** и отсутствие регулярной фотозащиты\n- **Гормональные факторы:** беременность и приём гормональных препаратов\n- **Возрастные изменения кожи**\n- **Фотосенсибилизирующие лекарственные средства**\n- **Бесконтрольная косметика и агрессивные пилинги**\n- **Перенесённые воспаления и инфекции кожи**\n\n### Основные виды пятен\n- **Мелазма и хлоазма:** симметричная пигментация на лице, часто связанная с солнцем и гормональным фоном.\n- **Лентиго:** чётко очерченные солнечные или возрастные пятна.\n- **Веснушки:** поверхностная пигментация, усиливающаяся летом.\n\n### Правила профилактики\n- Ежедневно используйте крем с **SPF 30+** и обновляйте защиту каждые **2 часа** на улице.\n- Полностью исключите солярий.\n- Не наносите парфюм и спиртовые тоники на кожу перед выходом на солнце.\n- Строго соблюдайте постпроцедурный режим после пилингов и лазера.\n\n### Сроки и методы лечения\nОптимальное время для коррекции пигментации — **осенне-зимний период**. По показаниям применяется комбинированная терапия:\n- **Мезотерапия и PRP-терапия**\n- **Осветляющие средства под контролем врача**\n- **Криотерапия** (при отдельных очагах лентиго)\n- **Лазерные платформы:** фракционный CO2, IPL, Q-Switched Nd:YAG и KTP-лазер',
      en: 'The primary pigment responsible for skin tone is **melanin**. When melanin accumulates unevenly in localized areas, brown or dark patches appear. **Melasma**, frequently seen in women in their 30s under estrogen influence, commonly darkens during sunny summer months.\n\n### Key Causes of Sun Spots & Hyperpigmentation\n- **Genetic predisposition** and baseline skin phototype\n- **Solar UV exposure** without consistent broad-spectrum protection\n- **Hormonal shifts:** pregnancy and hormonal therapy\n- **Natural skin aging** and cumulative photo-damage\n- **Photosensitizing medications**\n- **Unsupervised cosmetic products or aggressive peels**\n- **Skin infections and post-inflammatory reactions**\n\n### Common Types of Pigmentation\n- **Melasma & Chloasma:** Symmetrical facial patches triggered by UV light and hormonal activity.\n- **Lentigo:** Well-demarcated sun-induced or age-related spots.\n- **Ephelides (Freckles):** Superficial inherited spots that darken in summer.\n\n### Photoprotection Essentials\n- Apply broad-spectrum **SPF 30+** daily and reapply every **2 hours** outdoors.\n- Avoid tanning beds completely.\n- Do not apply perfume or alcohol-based toners before sun exposure.\n- Follow physician-directed post-procedure care after any peel or laser session.\n\n### Optimal Timing & Treatment Options\nActive pigment correction is safest during **autumn and winter months**. Depending on pigment depth, individualized or combination therapy is selected:\n- **Mesotherapy and PRP** to support dermal repair\n- **Physician-supervised topical brightening regimens**\n- **Cryotherapy** for selected superficial lentigines\n- **Medical lasers:** Fractional CO2, IPL, Q-Switched Nd:YAG, and KTP laser platforms',
    },
    coverImageUrl: '/images/dr-parviz/doctor-thulium-laser.jpg',
    readingTimeMinutes: 5,
    publishedAt: new Date('2023-08-22T09:00:00Z'),
    isFeatured: true,
    isPublished: true,
  },
  {
    slug: 'dermatoloq-secilerken-nelere-diqqet-edilmelidir',
    specialtySlug: 'dermatologiya',
    title: {
      az: 'Dermatoloq seçilərkən nələrə diqqət edilməlidir?',
      ru: 'На что обратить внимание при выборе врача-дерматолога?',
      en: 'What to Look for When Choosing a Dermatologist',
    },
    excerpt: {
      az: 'Doğru diaqnoz və təhlükəsiz müalicə üçün həkimin təhsili, ixtisaslaşma sahəsi, ünsiyyət keyfiyyəti və klinikanın texniki bazası necə qiymətləndirilməlidir?',
      ru: 'Как оценить образование, клинический профиль, коммуникацию с пациентом и оснащение клиники при выборе дерматолога.',
      en: 'Six key clinical pillars to evaluate when selecting a dermatologist: training, subspecialty focus, communication, reputation, equipment, and clinic quality.',
    },
    bodyMarkdown: {
      az: 'Dəri, saç və dırnaq sağlamlığı ilə bağlı müraciətlərdə düzgün həkim seçimi həm diaqnozun dəqiqliyini, həm də müalicənin təhlükəsizliyini müəyyən edir. Qərar verərkən aşağıdakı 6 əsas meyara diqqət etmək tövsiyə olunur.\n\n### 1. Tibbi təhsil və klinik təcrübə\nHəkimin ali tibbi təhsilini, dermatovenerologiya üzrə rəsmi ixtisaslaşmasını və beynəlxalq təlim proqramlarını araşdırın. Uzunillik klinik təcrübə fərqli dəri xəstəliklərini dəqiq ayırd etməyə imkan verir.\n\n### 2. İxtisaslaşma sahəsi\nDermatologiya geniş sahədir: klinik dermatologiya, trixologiya, dermatocərrahiyyə, lazer prosedurları və tibbi kosmetologiya fərqli bacarıqlar tələb edir. Müraciət etdiyiniz problemin həkimin əsas təcrübə istiqamətinə uyğunluğuna baxın.\n\n### 3. Kommunikasiya bacarığı\nYaxşı dermatoloq pasiyenti səbrlə dinləyir, diaqnozu və müalicə mərhələlərini sadə, aydın dildə izah edir. Pasiyentin suallarına açıq cavab verilməsi müalicəyə uyğunluğu gücləndirir.\n\n### 4. Pasiyent rəyləri və peşəkar reputasiya\nReal pasiyent təcrübələri və peşəkar tibbi cəmiyyətlərdəki üzvlüklər həkimin klinik yanaşması və pasiyent məmnuniyyəti barədə obyektiv təsəvvür yaradır.\n\n### 5. Müasir tibbi texnologiya və komanda\nRəqəmsal dermatoskopiya, trixoskopiya və sertifikatlı lazer sistemləri diaqnostikanın dəqiqliyini artırır. Peşəkar tibbi heyət və steril klinik mühit prosedurların təhlükəsizliyi üçün vacibdir.\n\n### 6. Klinikanın məkanı və təşkilati keyfiyyət\nMüalicə prosesi tez-tez nəzarət müayinələri tələb etdiyi üçün klinikanın əlçatanlığı, qəbul saatlarının aydınlığı və koordinasiya xidmətinin nizamlı olması vacib amildir.',
      ru: 'Выбор квалифицированного дерматолога напрямую влияет на точность диагноза и безопасность терапии. При выборе специалиста стоит опираться на шесть ключевых критериев.\n\n### 1. Медицинское образование и опыт\nУбедитесь в наличии профильного медицинского образования, официальной специализации по дерматовенерологии и регулярного повышения квалификации.\n\n### 2. Направление специализации\nДерматология включает клинический приём, трихологию, дерматохирургию, лазерную и эстетическую медицину. Важно, чтобы ваш запрос соответствовал практическому профилю врача.\n\n### 3. Коммуникация с пациентом\nВнимательный сбор анамнеза, понятное объяснение диагноза и чёткий письменный план лечения формируют доверие и повышают эффективность терапии.\n\n### 4. Отзывы пациентов и репутация\nРеальные отзывы пациентов и участие врача в профессиональных ассоциациях отражают стабильность клинических результатов.\n\n### 5. Современное оборудование и команда\nЦифровая дерматоскопия, трихоскопия и сертифицированные лазерные платформы обеспечивают высокую точность диагностики и безопасность процедур.\n\n### 6. Организация приёма и расположение клиники\nУдобный график, понятная запись и сопровождение координатора особенно важны при курсовом лечении и динамическом наблюдении.',
      en: 'Selecting the right dermatologist directly shapes diagnostic accuracy and treatment safety. Consider these six essential pillars before scheduling your consultation.\n\n### 1. Medical Education & Clinical Experience\nVerify formal medical licensure, specialist training in dermatovenerology, and ongoing international medical education.\n\n### 2. Subspecialty Alignment\nDermatology spans medical skin disease, trichology, dermatosurgery, laser protocols, and aesthetic dermatology. Ensure the physician has dedicated experience in your specific concern.\n\n### 3. Clear Patient Communication\nAn effective dermatologist listens carefully, explains the diagnosis in plain language, and provides a structured written care plan.\n\n### 4. Patient Reviews & Professional Standing\nVerified patient feedback alongside membership in recognized medical academies reflects consistent clinical care.\n\n### 5. Modern Diagnostic & Laser Technology\nDigital dermoscopy, trichoscopy, and CE-certified laser platforms improve diagnostic precision and procedural safety.\n\n### 6. Clinic Accessibility & Care Coordination\nClear clinic hours, convenient location, and organized follow-up coordination make multi-visit care seamless.',
    },
    coverImageUrl: '/images/dr-parviz/doctor-desk-consult.jpg',
    readingTimeMinutes: 4,
    publishedAt: new Date('2023-08-22T09:00:00Z'),
    isFeatured: true,
    isPublished: true,
  },
  {
    slug: 'dermatoloqa-en-cox-muraciet-olunan-xestelikler',
    specialtySlug: 'dermatologiya',
    title: {
      az: 'Dermatoloqa ən çox müraciət olunan xəstəliklər',
      ru: 'Наиболее частые причины обращения к дерматологу',
      en: 'Most Common Dermatological Conditions Seen in Clinical Practice',
    },
    excerpt: {
      az: 'Sızanaq (Akne Vulgaris), post-akne çapıqların kompleks müalicəsi, xalların dermatoskopik yoxlanması, ksantelazma və ziyil/papillomaların vaxtında müalicəsi.',
      ru: 'Акне, комплексная коррекция рубцов постакне, дерматоскопия родинок, удаление ксантелазм и своевременное лечение бородавок и папиллом.',
      en: 'An overview of frequent dermatology consultations: acne vulgaris, post-acne scar therapy, dermoscopic mole checks, xanthelasma, and HPV warts.',
    },
    bodyMarkdown: {
      az: 'Klinik praktikada pasiyentlərin dermatoloqa ən sıx müraciət etdiyi xəstəliklər vaxtında düzgün müalicə edilmədikdə həm estetik, həm də tibbi fəsadlara yol aça bilər.\n\n### Sızanaq (Akne Vulgaris)\nƏn çox yeniyetməlik dövründə və gənc yaşlarda rast gəlinir. Klinik müayinədən sonra xəstəliyin ağırlıq dərəcəsindən asılı olaraq adətən **3 aylıq sistemli və ya yerli müalicə kursu** planlaşdırılır. Müalicəni gecikdirmək dəridə qalıcı çapıq izlərinin əmələ gəlmə riskini artırır.\n\n### Post-akne çapıqların kompleks müalicəsi\nVaxtında müalicə olunmamış və ya sıxılmış sızanaqlardan sonra qalan çökək izlər tək üsulla deyil, dəri tipinə uyğun **kompleks protokollarla** bərpa olunur:\n- **Erbium və Fraksional CO2 lazer** yenilənməsi\n- **TCA Cross kimyəvi pilinqi**\n- **PRP plazmaterapiya** (kollagen bərpasını gücləndirmək üçün)\n\n### Xalların dermatoskopik yoxlanması və götürülməsi\nBədəndəki xalların forma, rəng və sərhəd dəyişiklikləri əvvəlcə ağrısız **dermatoskopiya** ilə qiymətləndirilir. Yalnız tibbi və ya estetik göstəriş olduqda xallar cərrahi və ya lazer üsulu ilə təhlükəsiz şəkildə götürülür.\n\n### Ksantelazma (göz qapaqlarında sarımtıl ləkələr)\nGöz ətrafında yaranan ksantelazma törəmələri **CO2 lazer** vasitəsilə dəqiq şəkildə təmizlənə bilir. Eyni zamanda bu əlamət bəzən qanda xolesterin və lipid mübadiləsi pozğunluğu ilə əlaqəli olduğu üçün **qanda lipid profilinin yoxlanması** vacibdir.\n\n### Ziyillər və Papillomalar (HPV)\nİnsan Papilloma Virusu (HPV) mənşəli ziyil və papillomalar əl, ayaq, üz və genital nahiyədə yarana bilər. Öz-özünə yayılmasının və yaxın təmasla yoluxmasının qarşısını almaq üçün vaxtında dermatoloji müalicə aparılması effektivdir.',
      ru: 'Среди наиболее частых причин визита к дерматологу — состояния, которые при своевременном лечении хорошо поддаются контролю без остаточных последствий.\n\n### Акне (Acne Vulgaris)\nЧаще развивается в подростковом и молодом возрасте. После осмотра назначается курс лечения продолжительностью обычно около **3 месяцев**. Затягивание терапии повышает риск стойких рубцов.\n\n### Комплексная коррекция рубцов постакне\nАтрофические рубцы после акне требуют комбинированного подхода:\n- **Эрбиевый и фракционный CO2-лазер**\n- **Локальный пилинг TCA Cross**\n- **PRP-терапия** для стимуляции коллагена\n\n### Дерматоскопия и удаление родинок\nПеред любым удалением родинки обязательно проводится безболезненная **дерматоскопия** для оценки структуры образования и выбора безопасной тактики.\n\n### Ксантелазма век\nЖелтоватые бляшки на веках деликатно удаляются **CO2-лазером**, при этом пациенту рекомендуется проверить **липидный профиль крови**.\n\n### Бородавки и папилломы (ВПЧ)\nОбразования на руках, стопах, лице и в интимной зоне склонны к распространению, поэтому своевременное врачебное удаление особенно эффективно.',
      en: 'Several common skin conditions account for a large share of dermatology visits, and early evaluation prevents long-term complications.\n\n### Acne Vulgaris\nCommon in adolescents and young adults, acne typically requires a structured **3-month medical regimen** after clinical grading. Delaying evidence-based treatment increases the likelihood of permanent scarring.\n\n### Comprehensive Post-Acne Scar Therapy\nAtrophic acne scars respond best to tailored combination protocols:\n- **Erbium and Fractional CO2 laser resurfacing**\n- **TCA Cross focal chemical reconstruction**\n- **PRP therapy** to support collagen remodeling\n\n### Dermoscopic Mole Evaluation & Removal\nPigmented moles are first examined with painless **digital dermoscopy** before any surgical or laser removal is considered.\n\n### Xanthelasma\nYellowish lipid plaques on the eyelids can be precisely treated with **CO2 laser**, alongside testing the patient’s **blood lipid profile**.\n\n### Warts and Papillomas (HPV)\nViral warts and papillomas on the hands, feet, face, or genital area should be treated promptly to prevent autoinoculation and spread.',
    },
    coverImageUrl: '/media/pilot/guide-dermoscopy.jpg',
    readingTimeMinutes: 5,
    publishedAt: new Date('2021-07-06T09:00:00Z'),
    isFeatured: true,
    isPublished: true,
  },
];

const PILOT_MEDIA = [
  {
    slug: 'tv-interview-skin-cancer-prevention',
    kind: 'tv_interview' as const,
    title: {
      az: 'Dermatoloq Dr. Pərviz Dadaşov — Dəri sağlamlığı və klinik tövsiyələr (TV Müsahibə)',
      ru: 'Др. Парвиз Дадашов — Здоровье кожи и клинические рекомендации (ТВ-интервью)',
      en: 'Dr. Parviz Dadashov — Skin Health & Clinical Dermatology Recommendations (TV Interview)',
    },
    outletName: 'TV Müsahibə · YouTube',
    summary: {
      az: 'Dəri xəstəliklərinin erkən diaqnostikası, günəşdən qorunma və müasir müalicə yanaşmaları.',
      ru: 'Ранняя диагностика кожных заболеваний, фотозащита и современные методы лечения.',
      en: 'Early diagnosis of skin conditions, sun protection habits, and evidence-based treatments.',
    },
    externalUrl: 'https://www.youtube.com/watch?v=L-Z_wV9YK3U',
    embedUrl: 'https://www.youtube-nocookie.com/embed/L-Z_wV9YK3U?autoplay=1&rel=0',
    thumbnailUrl: '/images/dr-parviz/doctor-broadcast-tv.jpg',
    publishedAt: '2024-05-18',
    isFeatured: true,
    sortOrder: 1,
  },
  {
    slug: 'youtube-hair-loss-myths',
    kind: 'youtube' as const,
    title: {
      az: 'Saç tökülməsi haqqında ən geniş yayılmış yanlış fikirlər',
      ru: 'Самые распространённые мифы о выпадении волос',
      en: 'Common Myths About Hair Loss — What Trichoscopy Actually Shows',
    },
    outletName: 'YouTube — Dr. Pərviz Dadaşov',
    summary: {
      az: 'Vitamin çatışmazlığı, genetik amillər və trixoskopiyanın rolu.',
      ru: 'Роль дефицитов, генетики и трихоскопии в диагностике алопеции.',
      en: 'Separating nutritional deficiencies, genetics, and evidence-based trichology care.',
    },
    externalUrl: 'https://www.youtube.com/watch?v=L-Z_wV9YK3U',
    embedUrl: null,
    thumbnailUrl: '/media/pilot/media-yt-1.jpg',
    publishedAt: '2024-09-25',
    isFeatured: true,
    sortOrder: 2,
  },
  {
    slug: 'tv-laser-safety-qa',
    kind: 'tv_interview' as const,
    title: {
      az: 'Lazer prosedurlarında pasiyent təhlükəsizliyi və həkim seçimi',
      ru: 'Безопасность лазерных процедур и важность врачебного контроля',
      en: 'Patient Safety and Physician Supervision in Laser Dermatology',
    },
    outletName: 'Tibbi Maarifləndirmə Proqramı',
    summary: {
      az: 'Yanıq və piqmentasiya fəsadlarının qarşısını almaq üçün düzgün protokol seçimi.',
      ru: 'Как правильный подбор протокола предотвращает ожоги и гиперпигментацию.',
      en: 'How proper phototype assessment prevents burns and post-laser pigmentation.',
    },
    externalUrl: 'https://www.youtube.com/watch?v=L-Z_wV9YK3U',
    embedUrl: null,
    thumbnailUrl: '/media/pilot/media-tv-2.jpg',
    publishedAt: '2025-01-30',
    isFeatured: false,
    sortOrder: 3,
  },
];

const PILOT_FAQS = [
  {
    slug: 'faq-who-is-dermatologist',
    groupKey: 'clinical',
    question: {
      az: 'Dermatoloq həkim kimdir?',
      ru: 'Кто такой врач-дерматолог?',
      en: 'Who is a dermatologist?',
    },
    answer: {
      az: 'Dəri, dəri törəmələri və selikli qişa xəstəliklərinin diaqnostikası, müalicəsi və profilaktikası ilə məşğul olan ixtisaslı həkimdir.',
      ru: 'Это профильный врач-специалист, занимающийся диагностикой, лечением и профилактикой заболеваний кожи, её придатков (волос, ногтей) и слизистых оболочек.',
      en: 'A dermatologist is a medical specialist trained in the diagnosis, treatment, and prevention of diseases of the skin, skin appendages (hair and nails), and mucous membranes.',
    },
    sortOrder: 1,
  },
  {
    slug: 'faq-what-does-dermatologist-do',
    groupKey: 'clinical',
    question: {
      az: 'Dermatoloq həkim nə edir?',
      ru: 'Чем занимается врач-дерматолог на приёме?',
      en: 'What does a dermatologist do during a consultation?',
    },
    answer: {
      az: 'Pasiyentdən ətraflı anamnez toplayır, kliniki müayinə aparır, ilkin diaqnoz qoyur və ehtiyac olduqda qan testləri, allergiya testləri, dermatoskopiya və ya dəri biopsiyası təyin edir.',
      ru: 'Собирает подробный анамнез, проводит клинический осмотр, устанавливает предварительный диагноз и при необходимости назначает анализы крови, аллергопробы, дерматоскопию или биопсию кожи.',
      en: 'Takes a detailed medical history, performs a thorough clinical examination, establishes a working diagnosis, and orders blood panels, allergy tests, dermoscopy, or skin biopsy when indicated.',
    },
    sortOrder: 2,
  },
  {
    slug: 'faq-when-to-visit-dermatologist',
    groupKey: 'clinical',
    question: {
      az: 'Dermatoloq həkimə nə vaxt müraciət edilir?',
      ru: 'Когда следует обратиться к дерматологу?',
      en: 'When should you consult a dermatologist?',
    },
    answer: {
      az: 'Dəridə, saçda, dırnaqda və ağız boşluğunda yaralar və ya narahatedici dəyişikliklər; genital/qasıq nahiyəsində qızartı və şişkinlik; saç tökülməsi; sistemik xəstəliklərin dəri əlamətləri; və ya həkim nəzarətli kosmetoloji prosedurlara ehtiyac olduqda.',
      ru: 'При появлении высыпаний, язв или изменений кожи, волос, ногтей и слизистой полости рта; покраснении и отёчности в интимной или паховой зоне; выпадении волос; кожных проявлениях внутренних болезней; а также для врачебных косметологических процедур.',
      en: 'Whenever you notice sores, rashes, or persistent changes on the skin, hair, nails, or oral mucosa; redness or swelling in the genital or groin area; hair loss; skin signs of systemic illness; or when seeking physician-supervised aesthetic procedures.',
    },
    sortOrder: 3,
  },
  {
    slug: 'faq-first-visit-prep',
    groupKey: 'preparation',
    question: {
      az: 'İlk müayinəyə gələrkən necə hazırlaşmalıyam?',
      ru: 'Как подготовиться к первичному приёму?',
      en: 'How should I prepare for my first visit?',
    },
    answer: {
      az: 'Mümkünsə müayinə günü üzdə və ya problemli dəri sahəsində tonal krem, rəngli məlhəm və ya ağır kosmetika olmasın. Əvvəlki analiz cavablarını və hal-hazırda istifadə etdiyiniz dərman/krem adlarını (və ya şəkillərini) özünüzlə gətirin.',
      ru: 'По возможности приходите без тонального крема и окрашивающих мазей на проблемных зонах. Возьмите результаты прошлых анализов и список или фото используемых препаратов.',
      en: 'Arrive without makeup or tinted ointments on affected areas when possible, and bring prior lab results plus a list or photos of current creams and medications.',
    },
    sortOrder: 4,
  },
  {
    slug: 'faq-optional-intake',
    groupKey: 'booking',
    question: {
      az: 'Qəbula yazılarkən ön anamnez anketini doldurmaq məcburidirmi?',
      ru: 'Обязательно ли заполнять предварительную анкету при записи?',
      en: 'Is the pre-visit questionnaire mandatory to request an appointment?',
    },
    answer: {
      az: 'Xeyr, tamamilə istəyə bağlıdır. Qəbul sorğusunu cəmi 20 saniyəyə göndərə bilərsiniz. İstəsəniz təsdiq ekranında 2 dəqiqəlik anketi dolduraraq həkimin müayinəyə əvvəlcədən hazırlaşmasına kömək edə bilərsiniz.',
      ru: 'Нет, анкета полностью добровольная. Заявку на приём можно оставить за 20 секунд, а при желании заполнить 2-минутную анкету на экране подтверждения.',
      en: 'No, it is completely optional. You can submit an appointment request in 20 seconds and optionally complete the 2-minute questionnaire afterward.',
    },
    sortOrder: 5,
  },
  {
    slug: 'faq-regional-schedule',
    groupKey: 'regional',
    question: {
      az: 'Regionlarda — Lənkəran, Şəki, Gəncə və Salyanda qəbullar hansı günlər keçirilir?',
      ru: 'По каким дням проходят выездные приёмы в Лянкяране, Шеки, Гяндже и Сальяне?',
      en: 'When are regional consultations held in Lənkəran, Şəki, Gəncə, and Salyan?',
    },
    answer: {
      az: 'Həftəiçi Bazar ertəsi–Cümə 09:00–16:00 saatlarında Bakıda Məlhəm Beynəlxalq Hospitalda qəbul aparılır. Şənbə günləri Lənkəran və Şəki, Bazar günləri isə Gəncə və Salyan üzrə planlaşdırılmış tarixlərdə regional qəbullar keçirilir.',
      ru: 'По будням с 09:00 до 16:00 приём проходит в Баку в госпитале Məlhəm. По субботам — выездные приёмы в Лянкяране и Шеки, по воскресеньям — в Гяндже и Сальяне по графику.',
      en: 'Weekdays from 09:00 to 16:00 are held in Baku at Məlhəm International Hospital. Regional visits run on scheduled Saturdays in Lənkəran and Şəki, and Sundays in Gəncə and Salyan.',
    },
    sortOrder: 6,
  },
];

const PILOT_LOCATIONS = [
  {
    slug: 'baku-melhem',
    kind: 'primary_clinic' as const,
    name: {
      az: 'Məlhəm Beynəlxalq Hospital',
      ru: 'Международный Госпиталь Məlhəm',
      en: 'Məlhəm International Hospital',
    },
    city: { az: 'Bakı', ru: 'Баку', en: 'Baku' },
    addressLine: {
      az: 'C. Naxçıvanski küçəsi 433',
      ru: 'ул. Дж. Нахчыванского, 433',
      en: 'Nakhchivanski 433',
    },
    district: { az: 'Nizami rayonu', ru: 'Низаминский район', en: 'Nizami District' },
    postalCode: 'AZ1118',
    phone: '+994 77 712 22 71',
    whatsappPhone: '994777122271',
    mapEmbedUrl:
      'https://www.google.com/maps?q=Melhem+Beynelxalq+Hospital+Nakhchivanski+433+Baku&output=embed',
    mapDirectionsUrl:
      'https://www.google.com/maps/search/?api=1&query=Melhem+Beynelxalq+Hospital+Nakhchivanski+433+Baku',
    recurringWeekdays: [1, 2, 3, 4, 5],
    hoursLabel: '09:00–16:00',
    isActive: true,
    sortOrder: 1,
  },
  {
    slug: 'lenkeran',
    kind: 'regional_clinic' as const,
    name: {
      az: 'Lənkəran Regional Qəbul',
      ru: 'Региональный приём — Лянкяран',
      en: 'Lənkəran Regional Clinic',
    },
    city: { az: 'Lənkəran', ru: 'Лянкяран', en: 'Lənkəran' },
    addressLine: {
      az: 'Lənkəran şəhəri (dəqiq klinika ünvanı təsdiq zamanı göndərilir)',
      ru: 'г. Лянкяран (точный адрес клиники уточняется при подтверждении)',
      en: 'Lənkəran City (exact partner clinic address shared upon confirmation)',
    },
    district: null,
    postalCode: null,
    phone: '+994 77 712 22 71',
    whatsappPhone: '994777122271',
    mapEmbedUrl: null,
    mapDirectionsUrl: null,
    recurringWeekdays: [6],
    hoursLabel: '09:00–16:00',
    isActive: true,
    sortOrder: 2,
  },
  {
    slug: 'seki',
    kind: 'regional_clinic' as const,
    name: {
      az: 'Şəki Regional Qəbul',
      ru: 'Региональный приём — Шеки',
      en: 'Şəki Regional Clinic',
    },
    city: { az: 'Şəki', ru: 'Шеки', en: 'Şəki' },
    addressLine: {
      az: 'Şəki şəhəri (dəqiq klinika ünvanı təsdiq zamanı göndərilir)',
      ru: 'г. Шеки (точный адрес клиники уточняется при подтверждении)',
      en: 'Şəki City (exact partner clinic address shared upon confirmation)',
    },
    district: null,
    postalCode: null,
    phone: '+994 77 712 22 71',
    whatsappPhone: '994777122271',
    mapEmbedUrl: null,
    mapDirectionsUrl: null,
    recurringWeekdays: [6],
    hoursLabel: '09:00–16:00',
    isActive: true,
    sortOrder: 3,
  },
  {
    slug: 'gence',
    kind: 'regional_clinic' as const,
    name: {
      az: 'Gəncə Regional Qəbul',
      ru: 'Региональный приём — Гянджа',
      en: 'Gəncə Regional Clinic',
    },
    city: { az: 'Gəncə', ru: 'Гянджа', en: 'Gəncə' },
    addressLine: {
      az: 'Gəncə şəhəri (dəqiq klinika ünvanı təsdiq zamanı göndərilir)',
      ru: 'г. Гянджа (точный адрес клиники уточняется при подтверждении)',
      en: 'Gəncə City (exact partner clinic address shared upon confirmation)',
    },
    district: null,
    postalCode: null,
    phone: '+994 77 712 22 71',
    whatsappPhone: '994777122271',
    mapEmbedUrl: null,
    mapDirectionsUrl: null,
    recurringWeekdays: [7],
    hoursLabel: '09:00–16:00',
    isActive: true,
    sortOrder: 4,
  },
  {
    slug: 'salyan',
    kind: 'regional_clinic' as const,
    name: {
      az: 'Salyan Regional Qəbul',
      ru: 'Региональный приём — Сальян',
      en: 'Salyan Regional Clinic',
    },
    city: { az: 'Salyan', ru: 'Сальян', en: 'Salyan' },
    addressLine: {
      az: 'Salyan şəhəri (dəqiq klinika ünvanı təsdiq zamanı göndərilir)',
      ru: 'г. Сальян (точный адрес клиники уточняется при подтверждении)',
      en: 'Salyan City (exact partner clinic address shared upon confirmation)',
    },
    district: null,
    postalCode: null,
    phone: '+994 77 712 22 71',
    whatsappPhone: '994777122271',
    mapEmbedUrl: null,
    mapDirectionsUrl: null,
    recurringWeekdays: [7],
    hoursLabel: '09:00–16:00',
    isActive: true,
    sortOrder: 5,
  },
  {
    slug: 'online',
    kind: 'online' as const,
    name: {
      az: 'Onlayn Video Konsultasiya',
      ru: 'Онлайн-видеоконсультация',
      en: 'Online Video Consultation',
    },
    city: { az: 'Onlayn', ru: 'Онлайн', en: 'Online' },
    addressLine: {
      az: 'Təhlükəsiz video əlaqə (yalnız aktiv olduqda)',
      ru: 'Защищённая видеосвязь (при активации услуги)',
      en: 'Secure video link (when enabled in clinic configuration)',
    },
    district: null,
    postalCode: null,
    phone: '+994 77 712 22 71',
    whatsappPhone: '994777122271',
    mapEmbedUrl: null,
    mapDirectionsUrl: null,
    recurringWeekdays: [1, 2, 3, 4, 5],
    hoursLabel: '16:00–18:00',
    isActive: true,
    sortOrder: 6,
  },
];

export async function seedPilotClinic(db: DrizzleDb = getDb()): Promise<void> {
  const specialtyIdBySlug = new Map<string, string>();

  // 1. Specialties
  for (const item of PILOT_SPECIALTIES) {
    const [row] = await db
      .insert(specialties)
      .values({
        slug: item.slug,
        title: item.title,
        shortSummary: item.shortSummary,
        bodyMarkdown: item.bodyMarkdown,
        preparationNotes: item.preparationNotes,
        heroImageUrl: item.heroImageUrl,
        iconKey: item.iconKey,
        intakeSchemaSlug: item.intakeSchemaSlug,
        faqs: item.faqs,
        sortOrder: item.sortOrder,
        isPublished: true,
      })
      .onConflictDoUpdate({
        target: specialties.slug,
        set: {
          title: item.title,
          shortSummary: item.shortSummary,
          bodyMarkdown: item.bodyMarkdown,
          preparationNotes: item.preparationNotes,
          heroImageUrl: item.heroImageUrl,
          iconKey: item.iconKey,
          intakeSchemaSlug: item.intakeSchemaSlug,
          faqs: item.faqs,
          sortOrder: item.sortOrder,
          isPublished: true,
          updatedAt: new Date(),
        },
      })
      .returning({ id: specialties.id, slug: specialties.slug });

    if (row) {
      specialtyIdBySlug.set(row.slug, row.id);
    }
  }

  // 2. Conditions & Procedures
  for (const item of PILOT_CONDITIONS) {
    const specialtyId = specialtyIdBySlug.get(item.specialtySlug);
    if (!specialtyId) continue;

    await db
      .insert(conditionsProcedures)
      .values({
        slug: item.slug,
        kind: item.kind,
        specialtyId,
        categoryKey: item.categoryKey,
        title: item.title,
        summary: item.summary,
        searchKeywords: item.searchKeywords,
        isFeatured: item.isFeatured,
        isPublished: true,
        sortOrder: item.sortOrder,
      })
      .onConflictDoUpdate({
        target: conditionsProcedures.slug,
        set: {
          kind: item.kind,
          specialtyId,
          categoryKey: item.categoryKey,
          title: item.title,
          summary: item.summary,
          searchKeywords: item.searchKeywords,
          isFeatured: item.isFeatured,
          isPublished: true,
          sortOrder: item.sortOrder,
          updatedAt: new Date(),
        },
      });
  }

  // 3. Clinical Devices
  for (const item of PILOT_DEVICES) {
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
          updatedAt: new Date(),
        },
      });
  }
  await db.delete(devices).where(
    notInArray(
      devices.slug,
      PILOT_DEVICES.map((d) => d.slug)
    )
  );

  // 4. Career Milestones
  for (const item of PILOT_MILESTONES) {
    await db
      .insert(careerMilestones)
      .values({
        slug: item.slug,
        yearStart: item.yearStart,
        yearEnd: item.yearEnd,
        roleTitle: item.roleTitle,
        organization: item.organization,
        location: item.location,
        description: item.description,
        isPublished: true,
        sortOrder: item.sortOrder,
      })
      .onConflictDoUpdate({
        target: careerMilestones.slug,
        set: {
          yearStart: item.yearStart,
          yearEnd: item.yearEnd,
          roleTitle: item.roleTitle,
          organization: item.organization,
          location: item.location,
          description: item.description,
          isPublished: true,
          sortOrder: item.sortOrder,
          updatedAt: new Date(),
        },
      });
  }
  await db.delete(careerMilestones).where(
    notInArray(
      careerMilestones.slug,
      PILOT_MILESTONES.map((m) => m.slug)
    )
  );

  // 5. Credentials
  for (const item of PILOT_CREDENTIALS) {
    await db
      .insert(credentials)
      .values({
        slug: item.slug,
        kind: item.kind,
        title: item.title,
        institution: item.institution,
        country: item.country,
        year: item.year,
        imageUrl: item.imageUrl,
        isFeatured: item.isFeatured,
        isPublished: true,
        sortOrder: item.sortOrder,
      })
      .onConflictDoUpdate({
        target: credentials.slug,
        set: {
          kind: item.kind,
          title: item.title,
          institution: item.institution,
          country: item.country,
          year: item.year,
          imageUrl: item.imageUrl,
          isFeatured: item.isFeatured,
          isPublished: true,
          sortOrder: item.sortOrder,
          updatedAt: new Date(),
        },
      });
  }

  // 6. Demo Verified Reviews
  for (const item of PILOT_DEMO_REVIEWS) {
    const specialtyId = specialtyIdBySlug.get(item.specialtySlug) ?? null;
    await db
      .insert(patientReviews)
      .values({
        slug: item.slug,
        authorDisplayName: item.authorDisplayName,
        specialtyId,
        rating: item.rating,
        quote: item.quote,
        source: item.source,
        reviewedAt: item.reviewedAt,
        isVerified: true,
        isPublished: true,
        sortOrder: item.sortOrder,
      })
      .onConflictDoUpdate({
        target: patientReviews.slug,
        set: {
          authorDisplayName: item.authorDisplayName,
          specialtyId,
          rating: item.rating,
          quote: item.quote,
          source: item.source,
          reviewedAt: item.reviewedAt,
          isVerified: true,
          isPublished: true,
          sortOrder: item.sortOrder,
          updatedAt: new Date(),
        },
      });
  }

  // 7. Consented Before/After Cases (replace legacy placeholder slugs with real clinical cases)
  await db
    .delete(beforeAfterCases)
    .where(inArray(beforeAfterCases.slug, ['demo-case-acne-scars', 'demo-case-rosacea-vascular']));

  for (const item of PILOT_DEMO_CASES) {
    const specialtyId = specialtyIdBySlug.get(item.specialtySlug);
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
        patientConsentDocumented: item.patientConsentDocumented,
        isPublished: item.isPublished,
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
          patientConsentDocumented: item.patientConsentDocumented,
          isPublished: item.isPublished,
          sortOrder: item.sortOrder,
          updatedAt: new Date(),
        },
      });
  }

  // 8. Patient Guides (Articles)
  for (const item of PILOT_ARTICLES) {
    const specialtyId = specialtyIdBySlug.get(item.specialtySlug) ?? null;
    await db
      .insert(articles)
      .values({
        slug: item.slug,
        specialtyId,
        title: item.title,
        excerpt: item.excerpt,
        bodyMarkdown: item.bodyMarkdown,
        coverImageUrl: item.coverImageUrl,
        readingTimeMinutes: item.readingTimeMinutes,
        publishedAt: item.publishedAt,
        isFeatured: item.isFeatured,
        isPublished: item.isPublished,
      })
      .onConflictDoUpdate({
        target: articles.slug,
        set: {
          specialtyId,
          title: item.title,
          excerpt: item.excerpt,
          bodyMarkdown: item.bodyMarkdown,
          coverImageUrl: item.coverImageUrl,
          readingTimeMinutes: item.readingTimeMinutes,
          publishedAt: item.publishedAt,
          isFeatured: item.isFeatured,
          isPublished: item.isPublished,
          updatedAt: new Date(),
        },
      });
  }
  await db.delete(articles).where(
    notInArray(
      articles.slug,
      PILOT_ARTICLES.map((a) => a.slug)
    )
  );

  // 9. Media Appearances
  for (const item of PILOT_MEDIA) {
    await db
      .insert(mediaAppearances)
      .values({
        slug: item.slug,
        kind: item.kind,
        title: item.title,
        outletName: item.outletName,
        summary: item.summary,
        externalUrl: item.externalUrl,
        embedUrl: item.embedUrl,
        thumbnailUrl: item.thumbnailUrl,
        publishedAt: item.publishedAt,
        isFeatured: item.isFeatured,
        isPublished: true,
        sortOrder: item.sortOrder,
      })
      .onConflictDoUpdate({
        target: mediaAppearances.slug,
        set: {
          kind: item.kind,
          title: item.title,
          outletName: item.outletName,
          summary: item.summary,
          externalUrl: item.externalUrl,
          embedUrl: item.embedUrl,
          thumbnailUrl: item.thumbnailUrl,
          publishedAt: item.publishedAt,
          isFeatured: item.isFeatured,
          isPublished: true,
          sortOrder: item.sortOrder,
          updatedAt: new Date(),
        },
      });
  }

  // 10. General Preparation & Booking FAQs
  for (const item of PILOT_FAQS) {
    await db
      .insert(generalFaqs)
      .values({
        slug: item.slug,
        groupKey: item.groupKey,
        question: item.question,
        answer: item.answer,
        isPublished: true,
        sortOrder: item.sortOrder,
      })
      .onConflictDoUpdate({
        target: generalFaqs.slug,
        set: {
          groupKey: item.groupKey,
          question: item.question,
          answer: item.answer,
          isPublished: true,
          sortOrder: item.sortOrder,
          updatedAt: new Date(),
        },
      });
  }
  await db.delete(generalFaqs).where(
    notInArray(
      generalFaqs.slug,
      PILOT_FAQS.map((f) => f.slug)
    )
  );

  // 11. Practice Locations
  const locationIdBySlug = new Map<string, string>();
  for (const loc of PILOT_LOCATIONS) {
    const [row] = await db
      .insert(practiceLocations)
      .values(loc)
      .onConflictDoUpdate({
        target: practiceLocations.slug,
        set: {
          kind: loc.kind,
          name: loc.name,
          city: loc.city,
          addressLine: loc.addressLine,
          district: loc.district,
          postalCode: loc.postalCode,
          phone: loc.phone,
          whatsappPhone: loc.whatsappPhone,
          mapEmbedUrl: loc.mapEmbedUrl,
          mapDirectionsUrl: loc.mapDirectionsUrl,
          recurringWeekdays: loc.recurringWeekdays,
          hoursLabel: loc.hoursLabel,
          isActive: loc.isActive,
          sortOrder: loc.sortOrder,
          updatedAt: new Date(),
        },
      })
      .returning({ id: practiceLocations.id, slug: practiceLocations.slug });

    if (row) {
      locationIdBySlug.set(row.slug, row.id);
    }
  }

  // 12. Dated Regional Visits (alternating Saturday Lənkəran/Şəki & Sunday Gəncə/Salyan for next 8 weeks)
  const upcomingSaturdays = getUpcomingWeekdayDates(6, 4);
  const upcomingSundays = getUpcomingWeekdayDates(7, 4);

  const regionalAssignments: Array<{ slug: string; visitDate: string }> = [
    ...upcomingSaturdays.map((visitDate, idx) => ({
      slug: idx % 2 === 0 ? 'lenkeran' : 'seki',
      visitDate,
    })),
    ...upcomingSundays.map((visitDate, idx) => ({
      slug: idx % 2 === 0 ? 'gence' : 'salyan',
      visitDate,
    })),
  ];

  for (const visit of regionalAssignments) {
    const locationId = locationIdBySlug.get(visit.slug);
    if (!locationId) continue;

    await db
      .insert(regionalVisitDates)
      .values({
        locationId,
        visitDate: visit.visitDate,
        startTime: '09:00',
        endTime: '16:00',
        isOpenForRequests: true,
      })
      .onConflictDoUpdate({
        target: [regionalVisitDates.locationId, regionalVisitDates.visitDate],
        set: {
          startTime: '09:00',
          endTime: '16:00',
          isOpenForRequests: true,
          updatedAt: new Date(),
        },
      });
  }

  // 13. Singleton Clinic Settings (auto-seeded from clinic.config.ts if empty)
  await getOrSeedClinicSettingsRow(db);
}

const isDirectExecution =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  seedPilotClinic()
    .then(async () => {
      console.log('Pilot clinic database seeded successfully.');
      await closeDb();
    })
    .catch(async (error) => {
      console.error('Failed to seed pilot clinic database:', error);
      await closeDb();
      process.exit(1);
    });
}
