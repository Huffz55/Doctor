import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { DeviceDTO } from '@/modules/clinical-cms';

interface DeviceShowcaseProps {
  locale: Locale;
  devices: DeviceDTO[];
}

export async function DeviceShowcase({ locale, devices }: DeviceShowcaseProps) {
  const t = await getTranslations({ locale, namespace: 'home' });

  return (
    <div className="space-y-10" data-testid="device-showcase">
      <div className="max-w-2xl">
        <h2 className="type-h2">{t('devicesTitle')}</h2>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {devices.map((device, index) => {
          const verifiedImage = resolveVerifiedPublicAsset(device.imageUrl);
          return (
            <EditorialReveal
              key={device.id}
              direction={index === 0 ? 'fromLeft' : index === 2 ? 'fromRight' : 'fromBottom'}
              delay={index * 0.08}
              className="h-full"
            >
              <article className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-warm-border hover:shadow-[0_14px_32px_-16px_rgba(8,34,54,0.14)]">
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-hairline bg-surface-subtle">
                  {verifiedImage ? (
                    <Image
                      src={verifiedImage}
                      alt={device.name}
                      fill
                      loading="eager"
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className={
                        verifiedImage.includes('/dr-parviz/')
                          ? 'object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]'
                          : 'object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]'
                      }
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-6 text-center">
                      <span className="font-serif text-lg text-ink-muted">{device.name}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-1.5 p-5">
                  <p className="text-xs font-medium text-accent-warm-ink">{device.category}</p>
                  <h3 className="font-serif text-xl font-medium leading-snug text-ink">
                    {device.name}
                  </h3>
                  {device.summary && (
                    <p className="text-sm leading-snug text-ink-secondary">{device.summary}</p>
                  )}
                </div>
              </article>
            </EditorialReveal>
          );
        })}
      </div>
    </div>
  );
}
