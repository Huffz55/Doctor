import { getTranslations } from 'next-intl/server';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import {
  DeviceShowcaseStage,
  type ResolvedDeviceItem,
} from '@/components/showcase/device-showcase-stage';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { DeviceDTO } from '@/modules/clinical-cms';

interface DeviceShowcaseProps {
  locale: Locale;
  devices: DeviceDTO[];
}

function toShortDeviceLabel(name: string): string {
  const trimmed = name.trim();
  const lower = trimmed.toLowerCase();
  if (lower.includes('dermatoskopiya')) return 'Dermatoskopiya';
  if (lower.includes('дерматоскопия')) return 'Дерматоскопия';
  if (lower.includes('dermoscopy')) return 'Dermoscopy';
  return trimmed;
}

export async function DeviceShowcase({ locale, devices }: DeviceShowcaseProps) {
  const t = await getTranslations({ locale, namespace: 'home' });

  const resolvedDevices: ResolvedDeviceItem[] = devices.map((device) => ({
    id: device.id,
    name: device.name,
    shortLabel: toShortDeviceLabel(device.name),
    category: device.category,
    summary: device.summary ?? '',
    imageSrc: resolveVerifiedPublicAsset(device.imageUrl),
  }));

  if (resolvedDevices.length === 0) return null;

  return (
    <div
      className="space-y-8 overflow-x-clip py-10 md:space-y-10 md:py-14 lg:py-16"
      data-testid="device-showcase"
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <EditorialReveal
          direction="fromBottom"
          className="mx-auto max-w-2xl space-y-2.5 text-center"
        >
          <p className="type-eyebrow text-accent-warm-ink">{t('devicesEyebrow')}</p>
          <h2 className="type-h2">{t('devicesTitle')}</h2>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            {t('devicesSubtitle')}
          </p>
        </EditorialReveal>
      </div>

      <DeviceShowcaseStage devices={resolvedDevices} tablistLabel={t('devicesTitle')} />
    </div>
  );
}
