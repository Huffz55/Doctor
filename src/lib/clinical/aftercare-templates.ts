export interface AftercareTemplate {
  key: string;
  title: string;
  instructions: string;
  warningSigns: string;
  nextStepNote: string;
}

export const AFTERCARE_TEMPLATES: readonly AftercareTemplate[] = [
  {
    key: 'laser_post_care',
    title: 'Lazer proseduru sonrası qulluq',
    instructions: [
      'İlk 48 saat ərzində işlənmiş nahiyəni isti su, buxar, sauna və hovuzdan qoruyun.',
      'Həkimin təyin etdiyi sakitləşdirici və bərpaedici kremi gündə 2 dəfə nazik qatla çəkin.',
      'Əmələ gələn incə qabıqları əl ilə qoparmayın, öz-özünə bərpa olunmasına imkan verin.',
      'Minimum 4 həftə ərzində hər səhər SPF 50 günəşdən qoruyucu krem istifadə edin və gün ərzində yeniləyin.',
      'İlk 7 gün ərzində pilinq, skrab və spirt tərkibli losyonlardan uzaq durun.',
    ].join('\n'),
    warningSigns:
      'Güclü şişkinlik, artan ağrı, irinli ifrazat və ya yüksək hərarət müşahidə etsəniz dərhal klinika ilə əlaqə saxlayın.',
    nextStepNote: 'Növbəti nəzarət müayinəsi 14 gün sonra planlaşdırılır.',
  },
  {
    key: 'acne_daily_regimen',
    title: 'Akne müalicəsi gündəlik rejimi',
    instructions: [
      'Səhər və axşam üzünüzü yumşaq, sabunsız yuyucu gel ilə yuyun və təmiz dəsmalla yüngülcə qurulayın.',
      'Təyin olunan müalicəvi krem və ya geli axşam saatlarında quru dəriyə nazik qatla tətbiq edin.',
      'Səhər saatlarında qeyri-komedogen nəmləndirici və SPF 30 və ya daha yüksək qoruyucu çəkin.',
      'Sızanaqları sıxmayın və əlavə ev qarışıqlarından istifadə etməyin.',
      'Yastıq üzünü həftədə ən azı 2 dəfə dəyişdirin və telefon ekranını təmiz saxlayın.',
    ].join('\n'),
    warningSigns:
      'Dəridə kəskin yanma, geniş qızartı və ya dözülməz qabıqlanma yaranarsa tətbiqi dayandırıb həkimə məlumat verin.',
    nextStepNote:
      'Müalicənin gedişatını qiymətləndirmək üçün 4–6 həftə sonra nəzarət qəbulu tövsiyə olunur.',
  },
  {
    key: 'dermoscopy_mole_monitoring',
    title: 'Dermatoskopiya və xal müşahidəsi',
    instructions: [
      'Ayda bir dəfə gün işığında dərinizdəki xalları forma, rəng və ölçü baxımından nəzərdən keçirin.',
      'Xalların yerləşdiyi nahiyələri mexaniki sürtünmədən və travmadan qoruyun.',
      'Günəşin aktiv olduğu saatlarda birbaşa günəş şüasından çəkinin və SPF 50 qoruyucu tətbiq edin.',
      'Solyari cihazlarından istifadə etməyin.',
    ].join('\n'),
    warningSigns:
      'Hər hansı xalda sürətli böyümə, rəng dəyişikliyi, qanama, qaşınma və ya asimmetriya hiss etsəniz planlaşdırılmış vaxtı gözləmədən müraciət edin.',
    nextStepNote: 'Planlı təkrar dermatoskopiya müayinəsi 6 ay sonra tövsiyə olunur.',
  },
  {
    key: 'skin_care_sun_protection',
    title: 'Dəri baxımı və günəşdən qorunma',
    instructions: [
      'Gündəlik baxımda dəri baryerini qoruyan ətirsiz nəmləndirici vasitələrə üstünlük verin.',
      'İlin bütün fəsillərində evdən çıxmadan 20 dəqiqə əvvəl SPF 50 günəşdən qoruyucu çəkin.',
      'Açıq havada qaldığınız müddətdə qoruyucu kremi hər 2–3 saatdan bir yeniləyin.',
      'İlıq su ilə qısa duş qəbul edin, duşdan sonra ilk 3 dəqiqə ərzində nəmləndirici tətbiq edin.',
    ].join('\n'),
    warningSigns:
      'Yeni səpgi, davamlı qaşınma və ya dəridə həssaslıq artarsa istifadə etdiyiniz məhsulları qeyd edib klinika ilə əlaqə saxlayın.',
    nextStepNote: 'Mövsümi dəri baxımının yenilənməsi üçün 3 ay sonra nəzarət məsləhət görülür.',
  },
  {
    key: 'general_post_visit',
    title: 'Ümumi müayinə sonrası təlimat',
    instructions: [
      'Həkim tərəfindən təyin edilən dərman və yerli vasitələri göstərilən ardıcıllıqla və müddət ərzində tətbiq edin.',
      'Özbaşına əlavə krem, steroid və ya reseptsiz vasitələr əlavə etməyin.',
      'Şikayətlərdə azalma olsa belə müalicə kursunu yarımçıq dayandırmayın.',
      'Qəbul zamanı istənilən laborator və ya instrumental müayinə nəticələrini növbəti görüşə özünüzlə gətirin.',
    ].join('\n'),
    warningSigns:
      'Gözlənilməz allergik reaksiya, nəfəs darlığı, sürətlə yayılan səpgi və ya yüksək hərarət hallarında təcili tibbi yardım və ya klinika ilə əlaqə saxlayın.',
    nextStepNote:
      'Nəticələrin dəyərləndirilməsi üçün həkimin təyin etdiyi tarixdə təkrar qəbula yazılın.',
  },
] as const;

export function getAftercareTemplateByKey(key: string): AftercareTemplate | undefined {
  return AFTERCARE_TEMPLATES.find((t) => t.key === key);
}
