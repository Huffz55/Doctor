import Image from 'next/image';
import { ArrowRight, Award, MapPin, ScanLine, ShieldCheck, UploadCloud } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { SurfaceBandStack, type BandDescriptor } from '@/components/layout/surface-band';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { ClinicalScopeTabs } from '@/components/showcase/clinical-scope-tabs';
import { CredentialLightbox } from '@/components/showcase/credential-lightbox';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { getAboutProfileData } from '@/modules/clinical-cms';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

const COUNTRY_LABELS: Record<string, { az: string; ru: string; en: string }> = {
  Europe: { az: 'Avropa', ru: 'Европа', en: 'Europe' },
  Austria: { az: 'Avstriya', ru: 'Австрия', en: 'Austria' },
  Germany: { az: 'Almaniya', ru: 'Германия', en: 'Germany' },
  France: { az: 'Fransa', ru: 'Франция', en: 'France' },
  Azerbaijan: { az: 'Azərbaycan', ru: 'Азербайджан', en: 'Azerbaijan' },
  Turkey: { az: 'Türkiyə', ru: 'Турция', en: 'Türkiye' },
  Türkiye: { az: 'Türkiyə', ru: 'Турция', en: 'Türkiye' },
};

interface AiWorkflowCopy {
  title: (years: number) => string;
  body: string;
  primaryCta: string;
  secondaryCta: string;
  previewHeading: string;
  previewBadge: string;
  previewImageAlt: string;
  steps: {
    uploadTitle: string;
    uploadDesc: string;
    reviewTitle: string;
    reviewDesc: string;
    visitTitle: string;
    visitDesc: string;
  };
  confidentialNote: string;
}

const AI_WORKFLOW_COPY: Record<Locale, AiWorkflowCopy> = {
  az: {
    title: (years) =>
      `${years}+ illik dermatoskopiya təcrübəsi və qəbuldan əvvəl ağıllı dəri hazırlığı`,
    body: 'Qəbula gəlməzdən əvvəl göndərdiyiniz dəri fotoları və laborator nəticələri sistemli şəkildə qruplaşdırılır. Dr. Pərviz Dadaşov müayinəyə artıq ilkin mənzərə ilə hazır daxil olur — nəticədə konsultasiya daha dəqiq və məqsədyönlü keçir.',
    primaryCta: 'İlkin qiymətləndirməyə başla',
    secondaryCta: 'Necə işlədiyinə bax',
    previewHeading: 'Qəbuldan əvvəl klinik xülasə',
    previewBadge: 'Məxfi',
    previewImageAlt: 'Dəri müayinəsi üçün ilkin foto nümunəsi',
    steps: {
      uploadTitle: 'Foto və analizlərin yüklənməsi',
      uploadDesc: 'Dəri görüntüsü və qan analizləri 2 dəqiqədə məxfi şəkildə əlavə olunur.',
      reviewTitle: 'ABCDE və göstəricilərin ön yoxlanışı',
      reviewDesc: 'Əsas vizual əlamətlər və Vitamin D, Ferritin kimi dəyərlər önə çıxarılır.',
      visitTitle: 'Həkim baxışı üçün hazır qəbul planı',
      visitDesc: 'Bütün qərarlar canlı dermatoskopiya zamanı Dr. Pərviz tərəfindən verilir.',
    },
    confidentialNote: 'Yalnız Dr. Pərviz Dadaşovun qəbuluna hazırlıq məqsədilə istifadə olunur.',
  },
  ru: {
    title: (years) => `${years}+ лет опыта в дерматоскопии и умная подготовка кожи до приёма`,
    body: 'Фотографии кожи и результаты анализов, отправленные заранее, структурируются в краткое клиническое резюме. Д-р Парвиз Дадашов начинает очный приём уже с ясной картиной — консультация проходит точнее и спокойнее.',
    primaryCta: 'Начать предоценку',
    secondaryCta: 'Посмотреть, как это работает',
    previewHeading: 'Клиническая сводка до визита',
    previewBadge: 'Конфиденциально',
    previewImageAlt: 'Пример фото кожи для предварительной оценки',
    steps: {
      uploadTitle: 'Загрузка фото и анализов',
      uploadDesc: 'Снимки кожи и результаты крови передаются защищённо за 2 минуты.',
      reviewTitle: 'Предварительный разбор ABCDE и анализов',
      reviewDesc:
        'Выделяются ключевые визуальные признаки и показатели вроде витамина D и ферритина.',
      visitTitle: 'Готовый план к очному осмотру',
      visitDesc: 'Диагноз и лечение всегда определяет лично д-р Парвиз после дерматоскопии.',
    },
    confidentialNote:
      'Используется исключительно для подготовки к очному приёму д-ра Парвиза Дадашова.',
  },
  en: {
    title: (years) =>
      `${years}+ years of dermoscopy paired with pre-visit AI skin & lab preparation`,
    body: 'Before you arrive, your skin photographs and lab results are organized into a clear clinical brief. Dr. Parviz Dadashov enters your appointment already oriented to key visual cues and blood markers — making every minute of your visit more focused.',
    primaryCta: 'Start pre-visit check',
    secondaryCta: 'See how it works',
    previewHeading: 'Pre-visit clinical brief',
    previewBadge: 'Private',
    previewImageAlt: 'Sample clinical skin photograph for pre-visit review',
    steps: {
      uploadTitle: 'Share skin photos & lab results',
      uploadDesc: 'Upload clear photos and blood panels securely in under two minutes.',
      reviewTitle: 'Structured ABCDE & biomarker check',
      reviewDesc: 'Highlights visual patterns alongside markers such as Vitamin D and Ferritin.',
      visitTitle: 'Doctor-reviewed consultation plan',
      visitDesc: 'Every diagnosis is made in person by Dr. Parviz during dermoscopy.',
    },
    confidentialNote:
      'Prepared privately for your in-person consultation with Dr. Parviz Dadashov.',
  },
};

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [config, about, tAbout, tNav, tHero, tMetrics] = await Promise.all([
    getResolvedClinicConfig(),
    getAboutProfileData(locale),
    getTranslations({ locale, namespace: 'about' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'hero' }),
    getTranslations({ locale, namespace: 'metrics' }),
  ]);

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const subtitle = resolveLocalized(config.doctor.subtitle, locale);
  const mission = resolveLocalized(config.doctor.mission, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const clinicCity = resolveLocalized(config.primaryClinic.city, locale);
  const portraitSrc = resolveVerifiedPublicAsset(config.doctor.portraitUrl);
  const aiCopy = AI_WORKFLOW_COPY[locale];

  const credentialsWithAssets = about.credentials.items.map((item) => {
    const localizedCountry =
      item.country && COUNTRY_LABELS[item.country]
        ? resolveLocalized(COUNTRY_LABELS[item.country]!, locale)
        : item.country;
    return {
      ...item,
      country: localizedCountry,
      verifiedImageSrc: resolveVerifiedPublicAsset(item.imageUrl),
    };
  });

  const bands: BandDescriptor[] = [
    {
      id: 'mission',
      enabled: Boolean(mission),
      tone: 'petrol',
      compact: true,
      topCurve: 'wave',
      bottomCurve: 'slant-soft',
      content: (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
          <EditorialReveal direction="fromLeft" className="space-y-2.5 lg:col-span-4">
            <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.09em] text-accent-warm-border uppercase">
              <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
              <span>{tAbout('eyebrow')}</span>
            </div>
            <h2
              id="about-mission-heading"
              className="font-serif text-[clamp(1.5rem,2.2vw,2rem)] font-medium leading-[1.18] tracking-[-0.015em] text-on-anchor"
            >
              {tAbout('missionTitle')}
            </h2>
          </EditorialReveal>

          <EditorialReveal direction="fromBottom" delay={0.08} className="relative lg:col-span-8">
            <span
              aria-hidden="true"
              className="pointer-events-none block select-none font-serif text-6xl leading-[0.55] text-accent-warm/45"
            >
              “
            </span>
            <blockquote aria-labelledby="about-mission-heading" className="mt-2.5">
              <p className="max-w-[56ch] font-serif text-lg leading-[1.52] text-on-anchor sm:text-xl lg:text-[1.45rem]">
                {mission}
              </p>
            </blockquote>
          </EditorialReveal>
        </div>
      ),
    },
    {
      id: 'timeline',
      enabled: about.milestones.length > 0,
      tone: 'canvas',
      content: (
        <div className="space-y-7">
          <EditorialReveal direction="fromLeft">
            <h2 className="type-h2">{tAbout('timelineTitle')}</h2>
          </EditorialReveal>

          <ol className="relative ml-2 space-y-5 border-l border-[var(--border-subtle)]">
            {about.milestones.map((item, index) => {
              const yearLabel =
                item.yearEnd === null
                  ? `${item.yearStart}–${tAbout('present')}`
                  : item.yearEnd === item.yearStart
                    ? `${item.yearStart}`
                    : `${item.yearStart}–${item.yearEnd}`;

              return (
                <li key={item.id} className="relative pl-7 sm:pl-9">
                  <span
                    className="absolute -left-[6.5px] top-1.5 h-3 w-3 rounded-full border-2 border-accent-warm bg-canvas ring-4 ring-canvas"
                    aria-hidden="true"
                  />
                  <EditorialReveal
                    direction={index % 2 === 0 ? 'fromBottom' : 'fromLeft'}
                    delay={Math.min(index * 0.05, 0.24)}
                    distance={16}
                  >
                    <div className="grid gap-1 border-b border-[var(--border-subtle)]/70 pb-5 md:grid-cols-12 md:gap-6">
                      <p className="font-mono text-sm font-medium tracking-wide text-accent-warm-ink tabular-nums md:col-span-3">
                        {yearLabel}
                      </p>
                      <div className="space-y-1 md:col-span-9">
                        <h3 className="font-serif text-lg font-medium leading-snug text-ink sm:text-[1.15rem]">
                          {item.roleTitle}
                        </h3>
                        <p className="text-sm font-medium text-primary">
                          {item.organization}
                          {item.location ? ` · ${item.location}` : ''}
                        </p>
                        {item.description && (
                          <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </EditorialReveal>
                </li>
              );
            })}
          </ol>
        </div>
      ),
    },
    {
      id: 'credentials',
      enabled: about.credentials.enabled,
      tone: 'canvas',
      content: (
        <div className="space-y-6">
          <EditorialReveal direction="fromLeft">
            <h2 className="type-h2">{tAbout('credentialsTitle')}</h2>
          </EditorialReveal>
          <CredentialLightbox
            items={credentialsWithAssets}
            labels={{
              all: tAbout('credentialKinds.all'),
              education: tAbout('credentialKinds.education'),
              membership: tAbout('credentialKinds.membership'),
              congress: tAbout('credentialKinds.congress'),
              certificate: tAbout('credentialKinds.certificate'),
              viewCertificate: tAbout('viewCertificate'),
            }}
          />
        </div>
      ),
    },
    {
      id: 'ai-workflow',
      enabled: true,
      tone: 'petrol',
      compact: true,
      topCurve: 'arch',
      bottomCurve: 'wave',
      content: (
        <div
          data-testid="about-ai-workflow"
          className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10"
        >
          <EditorialReveal direction="fromLeft" className="space-y-5 lg:col-span-6">
            <h2 className="font-serif text-[clamp(1.55rem,2.35vw,2.15rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
              {aiCopy.title(config.doctor.experienceYears)}
            </h2>
            <p className="max-w-[54ch] text-sm leading-relaxed text-on-anchor-muted sm:text-base">
              {aiCopy.body}
            </p>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Button
                asChild
                size="lg"
                variant="inverse"
                className="group w-full border border-accent-warm-border/75 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] transition-[transform,background-color,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm hover:bg-accent-warm-subtle active:translate-y-0 sm:w-auto"
              >
                <Link href="/intake">
                  {aiCopy.primaryCta}
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="inverse-outline"
                className="group w-full border-on-anchor/35 bg-on-anchor/6 text-on-anchor transition-[transform,background-color,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm/75 hover:bg-on-anchor/14 active:translate-y-0 sm:w-auto"
              >
                <Link href="/#ai-showcase">
                  <ScanLine className="h-4 w-4 text-accent-warm" aria-hidden="true" />
                  {aiCopy.secondaryCta}
                </Link>
              </Button>
            </div>
          </EditorialReveal>

          <EditorialReveal direction="fromRight" delay={0.08} className="lg:col-span-6">
            <div className="rounded-tl-[2rem] rounded-br-[2rem] rounded-tr-xl rounded-bl-xl border border-accent-warm/30 bg-cinema/75 p-5 text-on-anchor shadow-[0_24px_56px_-24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-on-anchor/12 pb-4">
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm border border-accent-warm/45 bg-cinema">
                    <Image
                      src="/images/showcase/skin-scan-portrait.jpg"
                      alt={aiCopy.previewImageAlt}
                      fill
                      loading="eager"
                      sizes="48px"
                      className="object-cover object-center"
                    />
                  </div>
                  <p className="font-serif text-base font-medium text-on-anchor sm:text-lg">
                    {aiCopy.previewHeading}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-accent-warm/40 bg-accent-warm/15 px-3 py-1 font-mono text-[11px] font-medium text-accent-warm-border">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {aiCopy.previewBadge}
                </span>
              </div>

              <ol className="mt-4 space-y-2.5">
                <li className="flex items-start gap-3 rounded-xl border border-on-anchor/12 bg-on-anchor/[0.04] p-3 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm/45">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent-warm/30 bg-accent-warm/12 text-accent-warm-border">
                    <UploadCloud className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-on-anchor">{aiCopy.steps.uploadTitle}</p>
                    <p className="text-xs leading-relaxed text-on-anchor-muted">
                      {aiCopy.steps.uploadDesc}
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 rounded-xl border border-on-anchor/12 bg-on-anchor/[0.04] p-3 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm/45">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent-warm/30 bg-accent-warm/12 text-accent-warm-border">
                    <ScanLine className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-on-anchor">{aiCopy.steps.reviewTitle}</p>
                    <p className="text-xs leading-relaxed text-on-anchor-muted">
                      {aiCopy.steps.reviewDesc}
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 rounded-xl border border-on-anchor/12 bg-on-anchor/[0.04] p-3 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm/45">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent-warm/30 bg-accent-warm/12 text-accent-warm-border">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-on-anchor">{aiCopy.steps.visitTitle}</p>
                    <p className="text-xs leading-relaxed text-on-anchor-muted">
                      {aiCopy.steps.visitDesc}
                    </p>
                  </div>
                </li>
              </ol>

              <p className="mt-4 border-t border-on-anchor/12 pt-3 text-xs leading-relaxed text-on-anchor-muted">
                {aiCopy.confidentialNote}
              </p>
            </div>
          </EditorialReveal>
        </div>
      ),
    },
    {
      id: 'scope',
      enabled: about.directory.length > 0,
      tone: 'canvas',
      content: (
        <div className="space-y-6">
          <EditorialReveal direction="fromLeft" className="max-w-2xl space-y-2">
            <h2 className="type-h2">{tAbout('scopeTitle')}</h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary sm:text-base">
              {tAbout('scopeSubtitle')}
            </p>
          </EditorialReveal>
          <EditorialReveal direction="fromBottom" delay={0.08}>
            <ClinicalScopeTabs
              items={about.directory}
              labels={{
                tabConditions: tAbout('scopeTabs.conditions'),
                tabCosmetology: tAbout('scopeTabs.cosmetology'),
                tabLaserSurgical: tAbout('scopeTabs.laserSurgical'),
              }}
            />
          </EditorialReveal>
        </div>
      ),
    },
  ];

  return (
    <>
      <EditorialPageHero
        variant="editorial"
        eyebrow={tAbout('eyebrow')}
        title={doctorName}
        lead={doctorTitle}
        subtitle={subtitle}
        actionsSlot={
          <div className="space-y-5 pt-1">
            <dl className="grid gap-3.5 border-t border-[var(--border-subtle)] pt-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm-ink"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-medium text-ink">{clinicName}</dt>
                  <dd className="text-ink-muted">{clinicCity}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Award
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm-ink"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-medium text-ink tabular-nums">
                    {tHero('factExperience', { years: config.doctor.experienceYears })}
                  </dt>
                  <dd className="text-ink-muted">
                    {tMetrics('membershipValue')} · {tMetrics('membershipLabel')}
                  </dd>
                </div>
              </div>
            </dl>

            <Button asChild size="lg" variant="primary">
              <Link href="/book">
                {tNav('book')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        }
        rightSlot={
          <div className="mx-auto w-full max-w-[298px] px-2 pb-2 lg:ml-auto lg:mr-0 lg:max-w-[308px]">
            <div className="group relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 translate-x-2 translate-y-2 rounded-t-[124px] rounded-b-xl border border-accent-warm/45 transition-[transform,border-color] duration-700 ease-out group-hover:translate-x-2.5 group-hover:translate-y-2.5 group-hover:border-accent-warm/80"
              />
              <div className="relative overflow-hidden rounded-t-[120px] rounded-b-xl border border-[var(--border-subtle)] bg-surface-subtle p-1.5 shadow-[0_18px_40px_-24px_rgba(9,34,53,0.28)] transition-colors duration-500 group-hover:border-accent-warm/60">
                <div className="relative aspect-[4/4.35] w-full overflow-hidden rounded-t-[114px] rounded-b-lg bg-surface-muted">
                  {portraitSrc ? (
                    <Image
                      src={portraitSrc}
                      alt={doctorName}
                      fill
                      priority
                      loading="eager"
                      sizes="(max-width: 1024px) 290px, 300px"
                      className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-8">
                      <span className="font-serif text-xl text-ink-muted">{doctorName}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        }
      />

      <SurfaceBandStack bands={bands} startTone="canvas" />
    </>
  );
}
