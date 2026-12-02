import Image from 'next/image';
import { Check } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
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
    <div className="space-y-10">
      <div className="max-w-2xl space-y-3">
        <h2 className="font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.015em] text-ink md:text-[2.125rem]">
          {t('devicesTitle')}
        </h2>
        <p className="text-base leading-relaxed text-ink-secondary">{t('devicesSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {devices.map((device) => {
          const verifiedImage = resolveVerifiedPublicAsset(device.imageUrl);
          return (
            <article
              key={device.id}
              className="flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-hairline bg-surface-subtle">
                {verifiedImage ? (
                  <Image
                    src={verifiedImage}
                    alt={`${device.name} — ${device.category}`}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-6 text-center">
                    <span className="font-serif text-lg text-ink-muted">{device.name}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col space-y-3 p-6">
                <p className="text-xs font-medium text-primary">{device.category}</p>
                <h3 className="text-lg font-semibold text-ink">{device.name}</h3>
                <p className="text-sm leading-relaxed text-ink-secondary">{device.summary}</p>
                {device.clinicalBenefits.length > 0 && (
                  <ul className="space-y-2 border-t border-hairline pt-4 text-sm text-ink-secondary">
                    {device.clinicalBenefits.map((benefit, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
