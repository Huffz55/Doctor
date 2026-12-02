import 'dotenv/config';
import { pathToFileURL } from 'node:url';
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
      az: 'Dəri, dırnaq və selikli qişa xəstəliklərinin sübuta əsaslanan diaqnostikası və fərdi müalicəsi.',
      ru: 'Доказательная диагностика и персонализированное лечение заболеваний кожи, ногтей и слизистых оболочек.',
      en: 'Evidence-based diagnosis and individualized management of skin, nail, and mucosal disorders.',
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
    heroImageUrl: '/media/pilot/specialty-dermatology.jpg',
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
    heroImageUrl: '/media/pilot/specialty-trichology.jpg',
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
    heroImageUrl: '/media/pilot/specialty-venereology.jpg',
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
    heroImageUrl: '/media/pilot/specialty-dermatosurgery.jpg',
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
      az: 'Lazer dermatologiyası protokolları pasiyentin dəri fototipinə (Fitzpatrick şkalası), çapığın dərinliyinə və mövsümi günəş aktivliyinə uyğun fərdi parametrlərlə seçilir. Fraksional CO2 və damar lazer sistemləri ilə təhlükəsiz bərpa və proqnozlaşdırılan klinik nəticə təmin edilir.',
      ru: 'Параметры лазерных протоколов подбираются индивидуально с учётом фототипа кожи по Фитцпатрику, глубины рубцов и сезона. Применяются фракционный CO2-лазер и сосудистые системы.',
      en: 'Laser protocols are calibrated to each patient’s Fitzpatrick phototype, scar depth, and seasonal UV exposure using fractional CO2 and vascular laser platforms.',
    },
    preparationNotes: {
      az: 'Lazer prosedurundan ən azı 2 həftə əvvəl solyari və aktiv günəşlənmədən çəkinin, retinoid tərkibli kremləri həkim məsləhəti ilə dayandırın.',
      ru: 'За 2 недели до лазерной процедуры избегайте активного загара и солярия; согласуйте отмену ретиноидов с врачом.',
      en: 'Avoid tanning and direct sun exposure for at least 2 weeks before laser sessions, and review topical retinoids with the physician.',
    },
    heroImageUrl: '/media/pilot/specialty-laser.jpg',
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
    heroImageUrl: '/media/pilot/specialty-cosmetology.jpg',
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
    sortOrder: 10,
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
    sortOrder: 11,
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
    sortOrder: 12,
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
    sortOrder: 13,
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
    sortOrder: 14,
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
    sortOrder: 15,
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
    sortOrder: 16,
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
    sortOrder: 17,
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
    sortOrder: 18,
  },
];

const PILOT_DEVICES = [
  {
    slug: 'digital-dermoscopy-system',
    name: 'FotoFinder Digital Dermoscopy',
    manufacturer: 'Germany',
    category: {
      az: 'Rəqəmsal Diaqnostika',
      ru: 'Цифровая диагностика',
      en: 'Digital Diagnostics',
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
    sortOrder: 1,
  },
  {
    slug: 'fractional-co2-laser',
    name: 'Fractional CO2 Medical Laser',
    manufacturer: 'European CE Certified',
    category: {
      az: 'Lazer Dermatologiyası',
      ru: 'Лазерная дерматология',
      en: 'Laser Dermatology',
    },
    summary: {
      az: 'Akne çapıqları, cərrahi izlər və dəri yenilənməsi üçün dərinliyi dəqiq tənzimlənən fraksional lazer platforması.',
      ru: 'Фракционная лазерная платформа с точной настройкой глубины для коррекции рубцов постакне и шрамов.',
      en: 'Precision-calibrated fractional laser system for acne scars, surgical scars, and controlled dermal remodeling.',
    },
    clinicalBenefits: {
      az: [
        'Dəri fototipinə uyğun fərdi enerji nəzarəti',
        'Ətraf sağlam toxumanın qorunması ilə sürətli bərpa',
        'Sertifikatlı tibbi təhlükəsizlik standartları',
      ],
      ru: [
        'Индивидуальный подбор энергии под фототип кожи',
        'Быстрое восстановление за счёт сохранения интактной ткани',
        'Сертифицированные медицинские стандарты безопасности',
      ],
      en: [
        'Phototype-calibrated energy control',
        'Faster recovery via fractional sparing of intact skin',
        'Medical CE-certified safety protocols',
      ],
    },
    imageUrl: '/media/pilot/device-laser-co2.jpg',
    sortOrder: 2,
  },
  {
    slug: 'vascular-ndyag-platform',
    name: 'Vascular & Pigment Nd:YAG / IPL',
    manufacturer: 'European CE Certified',
    category: {
      az: 'Damar və Piqment Korreksiyası',
      ru: 'Сосудистая и пигментная коррекция',
      en: 'Vascular & Pigment Platform',
    },
    summary: {
      az: 'Rozasea, üzdə xırda kapilyar şəbəkələri və səthi piqment ləkələrinin selektiv işıq enerjisi ilə korreksiyası.',
      ru: 'Селективная коррекция розацеа, телеангиэктазий и поверхностной гиперпигментации.',
      en: 'Selective light-based targeting of rosacea erythema, facial telangiectasias, and superficial pigment.',
    },
    clinicalBenefits: {
      az: [
        'İnteqrasiya olunmuş dəri soyutma sistemi',
        'Epidermisi zədələmədən hədəf damarlara təsir',
        'Minimal reabilitasiya müddəti',
      ],
      ru: [
        'Встроенная система контактного охлаждения',
        'Прицельное воздействие на сосуды без повреждения эпидермиса',
        'Минимальный период восстановления',
      ],
      en: [
        'Integrated contact skin cooling',
        'Selective vascular targeting sparing the epidermis',
        'Minimal post-session downtime',
      ],
    },
    imageUrl: '/media/pilot/device-vascular.jpg',
    sortOrder: 3,
  },
];

const PILOT_MILESTONES = [
  {
    slug: 'amu-medical-degree',
    yearStart: 2008,
    yearEnd: 2014,
    roleTitle: {
      az: 'Müalicə işi fakültəsi — Tibb üzrə ali təhsil',
      ru: 'Лечебный факультет — Высшее медицинское образование',
      en: 'Doctor of Medicine (MD) — Faculty of General Medicine',
    },
    organization: {
      az: 'Azərbaycan Tibb Universiteti',
      ru: 'Азербайджанский Медицинский Университет',
      en: 'Azerbaijan Medical University',
    },
    location: { az: 'Bakı, Azərbaycan', ru: 'Баку, Азербайджан', en: 'Baku, Azerbaijan' },
    description: {
      az: 'Fundamental kliniki təhsil və dermatovenerologiya üzrə elmi istiqamət.',
      ru: 'Фундаментальная клиническая подготовка и специализация в дерматовенерологии.',
      en: 'Core medical training with clinical focus in dermatology and venereology.',
    },
    sortOrder: 1,
  },
  {
    slug: 'dermatovenerology-residency',
    yearStart: 2014,
    yearEnd: 2018,
    roleTitle: {
      az: 'Dermatovenerologiya üzrə Rezidentura',
      ru: 'Резидентура по дерматовенерологии',
      en: 'Residency in Dermatology & Venereology',
    },
    organization: {
      az: 'İxtisaslaşmış Klinik Bazalar',
      ru: 'Специализированные клинические базы',
      en: 'Specialized Teaching Hospitals',
    },
    location: {
      az: 'Bakı / Beynəlxalq stajlar',
      ru: 'Баку / Международные стажировки',
      en: 'Baku & International Rotations',
    },
    description: {
      az: 'Klinik dermatologiya, dermatoskopiya, trixologiya və dermatocərrahiyyə üzrə tam ixtisaslaşma.',
      ru: 'Полная клиническая подготовка по дерматологии, дерматоскопии, трихологии и дерматохирургии.',
      en: 'Comprehensive specialty training across clinical dermatology, dermoscopy, trichology, and dermatosurgery.',
    },
    sortOrder: 2,
  },
  {
    slug: 'laser-and-aesthetic-fellowship',
    yearStart: 2018,
    yearEnd: 2021,
    roleTitle: {
      az: 'Lazer Dermatologiyası və Estetik Tibb İxtisaslaşması',
      ru: 'Специализация по лазерной дерматологии и эстетической медицине',
      en: 'Advanced Training in Laser & Aesthetic Dermatology',
    },
    organization: {
      az: 'Avropa Dermatologiya Təlim Proqramları',
      ru: 'Европейские образовательные программы по дерматологии',
      en: 'European Dermatology Continuing Education Programs',
    },
    location: { az: 'Avropa / Türkiyə', ru: 'Европа / Турция', en: 'Europe & Türkiye' },
    description: {
      az: 'Fraksional lazer protokolları, rəqəmsal dermatoskopiya və təhlükəsiz inyeksiya metodikaları.',
      ru: 'Протоколы фракционной лазерной терапии, цифровой дерматоскопии и безопасных инъекций.',
      en: 'Focused certification in fractional laser protocols, digital dermoscopy, and physician-led injectables.',
    },
    sortOrder: 3,
  },
  {
    slug: 'melhem-hospital-specialist',
    yearStart: 2021,
    yearEnd: null,
    roleTitle: {
      az: 'Həkim Dermatoveneroloq — Trixoloq — Kosmetoloq',
      ru: 'Врач дерматовенеролог — трихолог — косметолог',
      en: 'Consultant Dermatologist, Trichologist & Laser Specialist',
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
      az: 'Həftəiçi Bakıda əsas qəbul, həftəsonları isə Lənkəran, Şəki, Gəncə və Salyanda regional pasiyent qəbulları.',
      ru: 'Приём в Баку по будням и регулярные выездные приёмы в Лянкяране, Шеки, Гяндже и Сальяне по выходным.',
      en: 'Weekday practice in Baku alongside scheduled weekend regional clinics in Lənkəran, Şəki, Gəncə, and Salyan.',
    },
    sortOrder: 4,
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
      ru: 'По поводу длительной розацеа получилa понятный, поэтапный план лечения без лишних назначений. Уже со второго месяца кожа заметно успокоилась.',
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

// Pilot demo before/after cases — patient_consent_documented=true for dev/Playwright verification;
// hidden in production by default via site-config.features.enableBeforeAfter = false
const PILOT_DEMO_CASES = [
  {
    slug: 'demo-case-acne-scars',
    specialtySlug: 'lazer-dermatologiyasi',
    title: {
      az: 'Postakne atrofik çapıqlarının fraksional CO2 lazer korreksiyası',
      ru: 'Коррекция атрофических рубцов постакне фракционным CO2-лазером',
      en: 'Fractional CO2 laser remodeling of atrophic post-acne scars',
    },
    clinicalContext: {
      az: '3 seans fraksional CO2 lazer protokolu, seanslar arası 5 həftə fasilə və günəşdən qoruma rejimi.',
      ru: '3 сеанса фракционного CO2-лазера с интервалом 5 недель и строгой фотозащитой.',
      en: '3 fractional CO2 laser sessions spaced 5 weeks apart with structured photoprotection.',
    },
    sessionsCount: 3,
    beforeImageUrl: '/media/pilot/case-acne-before.jpg',
    afterImageUrl: '/media/pilot/case-acne-after.jpg',
    patientConsentDocumented: true,
    isPublished: true,
    sortOrder: 1,
  },
  {
    slug: 'demo-case-rosacea-vascular',
    specialtySlug: 'dermatologiya',
    title: {
      az: 'Eritematoteleangiektatik rozaseanın kombinəedilmiş nəzarəti',
      ru: 'Комбинированный контроль эритематозно-телеангиэктатической розацеа',
      en: 'Combined medical and vascular laser management of rosacea',
    },
    clinicalContext: {
      az: '12 həftəlik yerli dermatoloji terapiya və 2 seans damar lazeri sonrası qızartı intensivliyinin azalması.',
      ru: '12 недель наружной терапии и 2 сеанса сосудистого лазера для снижения стойкой эритемы.',
      en: '12 weeks of topical medical therapy paired with 2 vascular laser sessions.',
    },
    sessionsCount: 2,
    beforeImageUrl: '/media/pilot/case-rosacea-before.jpg',
    afterImageUrl: '/media/pilot/case-rosacea-after.jpg',
    patientConsentDocumented: true,
    isPublished: true,
    sortOrder: 2,
  },
];

const PILOT_ARTICLES = [
  {
    slug: 'xallarin-dermatoskopik-yoxlanmasi-ne-vaxt-vacibdir',
    specialtySlug: 'dermatocerrahiyye',
    title: {
      az: 'Xalların dermatoskopik yoxlanması nə vaxt vacibdir? ABCDE meyarları',
      ru: 'Когда важно пройти дерматоскопию родинок? Критерии ABCDE',
      en: 'When Should You Schedule a Dermoscopy Mole Check? The ABCDE Criteria',
    },
    excerpt: {
      az: 'Dəri xallarında diqqət edilməli erkən vizual dəyişikliklər və illik profilaktik dermatoskopiyanın əhəmiyyəti.',
      ru: 'Ранние визуальные признаки изменений родинок и роль ежегодной профилактической дерматоскопии.',
      en: 'Key visual changes to watch for in pigmented lesions and why annual dermoscopic mapping matters.',
    },
    bodyMarkdown: {
      az: 'Xalların əksəriyyəti xoşxassəlidir, lakin forma, rəng və ya ölçüdə yeni dəyişikliklər mütləq dermatoloq tərəfindən qiymətləndirilməlidir.\n\n### ABCDE meyarları\n- **A (Asimmetriya):** Xalın bir yarısının digərinə bənzəməməsi.\n- **B (Sərhədlər):** Kənarların nahamar və ya qeyri-dəqiq olması.\n- **C (Rəng):** Eyni xalda birdən çox tünd-açıq çaların görünməsi.\n- **D (Diametr):** 6 mm-dən böyük və ya sürətlə böyüyən törəmələr.\n- **E (Təkamül):** Son aylarda qanama, qaşınma, qabıqlanma və ya forma dəyişikliyi.\n\nRəqəmsal dermatoskopiya ağrısızdır və şübhəli dəyişiklikləri gözlə görünmədən əvvəl aşkarlamağa kömək edir.',
      ru: 'Большинство родинок доброкачественны, однако любое изменение формы, цвета или размера требует осмотра дерматолога.\n\n### Критерии ABCDE\n- **A (Асимметрия):** Одна половина не совпадает с другой.\n- **B (Границы):** Неровные или размытые края.\n- **C (Цвет):** Неравномерная окраска в пределах одного образования.\n- **D (Диаметр):** Более 6 мм или активный рост.\n- **E (Эволюция):** Кровоточивость, зуд или изменение формы в динамике.',
      en: 'Most moles are benign, yet any new change in shape, color, or size warrants dermatologic evaluation.\n\n### The ABCDE Criteria\n- **A (Asymmetry):** One half does not match the other.\n- **B (Border):** Irregular, scalloped, or poorly defined edges.\n- **C (Color):** Multiple shades within a single lesion.\n- **D (Diameter):** Larger than 6 mm or actively expanding.\n- **E (Evolving):** Recent bleeding, crusting, itching, or structural change.',
    },
    coverImageUrl: '/media/pilot/guide-dermoscopy.jpg',
    readingTimeMinutes: 4,
    publishedAt: new Date('2026-10-10T09:00:00Z'),
    isFeatured: true,
    isPublished: true,
  },
  {
    slug: 'akne-mualicesinde-en-cox-edilen-5-sehv',
    specialtySlug: 'dermatologiya',
    title: {
      az: 'Akne (sızanaq) müalicəsində ən çox edilən 5 səhv',
      ru: '5 самых частых ошибок при лечении акне',
      en: '5 Common Mistakes That Delay Acne Recovery',
    },
    excerpt: {
      az: 'Aqressiv skrablar, özbaşına antibiotik məlhəmlər və müalicəni erkən dayandırmaq niyə çapıq riskini artırır?',
      ru: 'Почему агрессивные скрабы, бесконтрольные антибиотики и ранняя отмена терапии повышают риск рубцов.',
      en: 'Why harsh scrubs, unguided topical antibiotics, and stopping therapy early increase post-acne scarring.',
    },
    bodyMarkdown: {
      az: 'Akne kosmetik qüsur deyil, pilosebase vahidin xroniki iltihablı xəstəliyidir. Sübuta əsaslanan müalicədə səbir və dəri baryerini qorumaq əsas şərtdir.\n\n1. Sızanaqları mexaniki sıxmaq — dərin iltihab və atrofik çapıq riskini kəskin artırır.\n2. Spirtli losyonlar və sərt skrablar — dəri baryerini pozaraq yağ ifrazını daha da stimullaşdırır.\n3. Müalicəni 2–3 həftədə dayandırmaq — klinik dəyişiklik adətən 6–8 həftədən sonra sabitləşir.\n4. Günəşdən qorunmamaq — post-iltihabi piqment ləkələrini tündləşdirir.\n5. Özbaşına antibiotik kremlər — bakterial rezistentliyə səbəb olur.',
      ru: 'Акне — хроническое воспалительное заболевание, а не косметический дефект. Защита кожного барьера и регулярность терапии критически важны для профилактики рубцов.',
      en: 'Acne is a chronic inflammatory follicular disorder rather than a hygiene issue. Protecting the skin barrier and maintaining consistent evidence-based therapy for 8–12 weeks prevents permanent scarring.',
    },
    coverImageUrl: '/media/pilot/guide-acne.jpg',
    readingTimeMinutes: 5,
    publishedAt: new Date('2026-10-22T09:00:00Z'),
    isFeatured: true,
    isPublished: true,
  },
  {
    slug: 'psoriaz-zamani-gundelik-deri-qullugu',
    specialtySlug: 'dermatologiya',
    title: {
      az: 'Psoriaz (sədəf) zamanı gündəlik dəri qulluğu və kəskinləşmə tetikleyiciləri',
      ru: 'Ежедневный уход за кожей при псориазе и триггеры обострений',
      en: 'Daily Skin Barrier Care and Flare Triggers in Psoriasis',
    },
    excerpt: {
      az: 'Emolyent seçimi, stress və mövsümi amillərin psoriaz gedişatına təsiri haqqında pasiyent bələdçisi.',
      ru: 'Руководство для пациентов по выбору эмолентов и контролю сезонных и стрессовых триггеров псориаза.',
      en: 'A practical patient guide to emollient selection, seasonal shifts, and flare prevention in psoriasis.',
    },
    bodyMarkdown: {
      az: 'Psoriaz müalicəsində dərman terapiyası ilə yanaşı gündəlik nəmləndirmə (emolyentlər), ilıq duş vərdişi və mexaniki sürtünmənin azaldılması remissiya müddətini uzadır.\n\n### Əsas tövsiyələr\n- Duşdan dərhal sonra ətirsiz emolyent tətbiq edin.\n- Qabıqları zorla qoparmayın (Köbner fenomeni yeni ocaqlar yarada bilər).\n- Boğaz infeksiyaları və yüksək stress dövrlərində həkiminizlə planı yeniləyin.',
      ru: 'Помимо медикаментозной терапии, регулярное применение эмолентов без отдушек, тёплый душ и бережное отношение к коже существенно продлевают ремиссию при псориазе.',
      en: 'Alongside prescription therapy, fragrance-free emollients immediately after lukewarm bathing and avoiding mechanical scratching (Koebner phenomenon) meaningfully prolong remission.',
    },
    coverImageUrl: '/media/pilot/guide-psoriasis.jpg',
    readingTimeMinutes: 4,
    publishedAt: new Date('2026-11-05T09:00:00Z'),
    isFeatured: true,
    isPublished: true,
  },
];

const PILOT_MEDIA = [
  {
    slug: 'tv-interview-skin-cancer-prevention',
    kind: 'tv_interview' as const,
    title: {
      az: 'Günəşdən qorunma və xalların erkən diaqnostikası haqqında televiziya müsahibəsi',
      ru: 'Телевизионное интервью о фотозащите и ранней диагностике родинок',
      en: 'Television Interview on Photoprotection and Early Mole Screening',
    },
    outletName: 'Sağlamlıq TV / Baku',
    summary: {
      az: 'Yay və payız aylarında SPF seçimi və dermatoskopik yoxlama tezliyi.',
      ru: 'Выбор SPF и частота профилактических осмотров у дерматолога.',
      en: 'Practical SPF guidance and recommended dermoscopy screening intervals.',
    },
    externalUrl: 'https://www.youtube.com/@dermatoloqparviz',
    embedUrl: null,
    thumbnailUrl: '/media/pilot/media-tv-1.jpg',
    publishedAt: '2026-08-18',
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
    externalUrl: 'https://www.youtube.com/@dermatoloqparviz',
    embedUrl: null,
    thumbnailUrl: '/media/pilot/media-yt-1.jpg',
    publishedAt: '2026-09-25',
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
    externalUrl: 'https://www.youtube.com/@dermatoloqparviz',
    embedUrl: null,
    thumbnailUrl: '/media/pilot/media-tv-2.jpg',
    publishedAt: '2026-10-30',
    isFeatured: false,
    sortOrder: 3,
  },
];

const PILOT_FAQS = [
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
    sortOrder: 1,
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
    sortOrder: 2,
  },
  {
    slug: 'faq-regional-schedule',
    groupKey: 'regional',
    question: {
      az: 'Regionlarda (Lənkəran, Şəki, Gəncə, Salyan) qəbullar hansı günlər keçirilir?',
      ru: 'По каким дням проходят выездные приёмы в регионах (Лянкяран, Шеки, Гянджа, Сальян)?',
      en: 'When are regional consultations held in Lənkəran, Şəki, Gəncə, and Salyan?',
    },
    answer: {
      az: 'Həftəiçi (Bazar ertəsi–Cümə, 09:00–16:00) Bakıda Məlhəm Beynəlxalq Hospitalda qəbul aparılır. Şənbə günləri Lənkəran və Şəki, Bazar günləri isə Gəncə və Salyan üzrə planlaşdırılmış tarixlərdə regional qəbullar keçirilir.',
      ru: 'По будням (09:00–16:00) приём проходит в Баку в госпитале Məlhəm. По субботам — выездные приёмы в Лянкяране и Шеки, по воскресеньям — в Гяндже и Сальяне по графику.',
      en: 'Weekdays (Mon–Fri, 09:00–16:00) are held in Baku at Məlhəm International Hospital. Regional visits run on scheduled Saturdays (Lənkəran / Şəki) and Sundays (Gəncə / Salyan).',
    },
    sortOrder: 3,
  },
  {
    slug: 'faq-booking-confirmation',
    groupKey: 'booking',
    question: {
      az: 'Saytdan göndərdiyim qəbul sorğusu necə təsdiqlənir?',
      ru: 'Как подтверждается заявка на приём с сайта?',
      en: 'How is my online appointment request confirmed?',
    },
    answer: {
      az: 'Sorğunuz qeydiyyata alındıqdan sonra sizə fərdi istinad kodu təqdim olunur və klinika koordinatoru seçdiyiniz saat aralığını dəqiqləşdirmək üçün qısa müddətdə telefon və ya WhatsApp ilə əlaqə saxlayır.',
      ru: 'После отправки заявки вы получаете индивидуальный код обращения, и координатор клиники связывается с вами по телефону или WhatsApp для подтверждения точного времени.',
      en: 'You immediately receive a personal reference code, and the clinic coordinator contacts you via phone or WhatsApp to confirm your exact visit time.',
    },
    sortOrder: 4,
  },
  {
    slug: 'faq-children-consultations',
    groupKey: 'first_visit',
    question: {
      az: 'Uşaqlar üçün dermatoloji qəbul aparılırmı?',
      ru: 'Проводится ли приём детей у дерматолога?',
      en: 'Do you see pediatric dermatology patients?',
    },
    answer: {
      az: 'Bəli, uşaqlarda atopik dermatit, allergik səpgilər, ziyillər və digər dəri problemləri üzrə valideyn müşayiəti ilə müayinə aparılır.',
      ru: 'Да, проводится приём детей с атопическим дерматитом, аллергическими высыпаниями, бородавками и другими кожными заболеваниями в сопровождении родителей.',
      en: 'Yes, pediatric evaluations for atopic dermatitis, allergic rashes, warts, and common skin conditions are conducted with a parent or guardian present.',
    },
    sortOrder: 5,
  },
  {
    slug: 'faq-privacy-encryption',
    groupKey: 'preparation',
    question: {
      az: 'Onlayn doldurduğum sağlamlıq məlumatlarının təhlükəsizliyi necə təmin olunur?',
      ru: 'Как защищены медицинские данные, переданные через форму?',
      en: 'How is my submitted health information protected?',
    },
    answer: {
      az: 'Bütün əlaqə və ön anamnez məlumatları müasir şifrələmə standartları ilə qorunur, üçüncü tərəflərlə paylaşılmır və yalnız məhdud saxlama müddəti ərzində həkim baxışı üçün saxlanılır.',
      ru: 'Все контактные данные и ответы анкеты хранятся в зашифрованном виде, не передаются третьим лицам и подлежат ограниченному сроку хранения.',
      en: 'All contact details and pre-visit intake answers are encrypted at rest, never shared with third parties, and automatically subject to a strict data retention policy.',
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

  // 7. Demo Consented Before/After Cases (flag-gated off by default in site-config)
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
