import { getTranslations } from 'next-intl/server';
import {
  FirstVisitScrollytelling,
  type FirstVisitStepItem,
} from '@/components/showcase/first-visit-scrollytelling';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';

const STEP_MEDIA = [
  { path: '/images/showcase/clinic-room-real.jpg', objectPosition: 'center' as const },
  { path: '/images/showcase/dermoscopy-consultation.jpg', objectPosition: 'center' as const },
  { path: '/images/dr-parviz/doctor-desk-consult.jpg', objectPosition: 'top' as const },
  { path: '/images/showcase/cosmetology-clinic.jpg', objectPosition: 'center' as const },
];

export async function FirstVisitSteps({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });

  const rawSteps = [
    {
      num: '01',
      tabLabel: t('firstVisitSteps.step1Tab'),
      title: t('firstVisitSteps.step1Title'),
      body: t('firstVisitSteps.step1Body'),
    },
    {
      num: '02',
      tabLabel: t('firstVisitSteps.step2Tab'),
      title: t('firstVisitSteps.step2Title'),
      body: t('firstVisitSteps.step2Body'),
    },
    {
      num: '03',
      tabLabel: t('firstVisitSteps.step3Tab'),
      title: t('firstVisitSteps.step3Title'),
      body: t('firstVisitSteps.step3Body'),
    },
    {
      num: '04',
      tabLabel: t('firstVisitSteps.step4Tab'),
      title: t('firstVisitSteps.step4Title'),
      body: t('firstVisitSteps.step4Body'),
    },
  ];

  const steps: FirstVisitStepItem[] = rawSteps.map((step, index) => {
    const media = STEP_MEDIA[index]!;
    return {
      ...step,
      imageSrc: resolveVerifiedPublicAsset(media.path) ?? media.path,
      imageAlt: step.title,
      objectPosition: media.objectPosition,
    };
  });

  return <FirstVisitScrollytelling title={t('firstVisitTitle')} steps={steps} />;
}
