import Image from 'next/image';
import { ArrowRight, Award, ShieldCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialParallaxFrame, EditorialReveal } from '@/components/motion/editorial-reveal';
import { AmbientClinicalShowreel } from '@/components/showcase/ambient-clinical-showreel';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { SiteConfig } from '@/modules/site-config';

interface DoctorStoryBandProps {
  locale: Locale;
  config: SiteConfig;
  portraitSrc: string | null;
}

export async function DoctorStoryBand({ locale, config, portraitSrc }: DoctorStoryBandProps) {
  const t = await getTranslations({ locale, namespace: 'doctorStory' });
  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);

  const showreelVideoSrc =
    resolveVerifiedPublicAsset('/media/dr-parviz/clinic-showreel.mp4') ??
    resolveVerifiedPublicAsset('/media/dr-parviz/reel-1.mp4');
  const showreelPosterSrc =
    resolveVerifiedPublicAsset('/images/dr-parviz/clinic-showreel-poster.jpg') ??
    resolveVerifiedPublicAsset('/images/dr-parviz/reel-1-poster.jpg');
  const consultPhotoSrc =
    resolveVerifiedPublicAsset('/images/dr-parviz/doctor-desk-consult.jpg') ?? portraitSrc;

  return (
    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
      {/* Left: Sculpted Ambient Clinical Showreel paired with Consultation Photography */}
      <div className="relative lg:col-span-6">
        <div className="grid grid-cols-12 items-end gap-4">
          <EditorialReveal direction="fromLeft" className="col-span-7">
            {showreelVideoSrc ? (
              <AmbientClinicalShowreel
                videoSrc={showreelVideoSrc}
                posterSrc={showreelPosterSrc}
                instagramUrl={config.socials.instagram}
                labels={{
                  videoAriaLabel: t('showreelAriaLabel'),
                  unmuteLabel: t('showreelUnmute'),
                  muteLabel: t('showreelMute'),
                  pauseLabel: t('showreelPause'),
                  playLabel: t('showreelPlay'),
                  watchOnInstagram: t('showreelInstagram'),
                }}
              />
            ) : (
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-accent-warm-border bg-surface-backdrop shadow-[0_20px_44px_-18px_rgba(8,34,54,0.18)]">
                <Image
                  src="/images/showcase/clinic-reception.jpg"
                  alt={resolveLocalized(config.primaryClinic.name, locale)}
                  fill
                  loading="eager"
                  sizes="(max-width: 1024px) 60vw, 360px"
                  className="object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
              </div>
            )}
          </EditorialReveal>

          <EditorialReveal direction="fromRight" delay={0.14} className="col-span-5">
            <EditorialParallaxFrame offsetY={12}>
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-accent-warm-border bg-surface-backdrop shadow-[0_20px_44px_-18px_rgba(8,34,54,0.22)]">
                {consultPhotoSrc ? (
                  <Image
                    src={consultPhotoSrc}
                    alt={`${doctorName} · ${doctorTitle}`}
                    fill
                    loading="eager"
                    sizes="(max-width: 1024px) 40vw, 240px"
                    className="object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-4 text-center">
                    <span className="font-serif text-lg text-ink-muted">{doctorName}</span>
                  </div>
                )}
              </div>
            </EditorialParallaxFrame>
          </EditorialReveal>
        </div>
      </div>

      {/* Right: Clinical Philosophy Narrative */}
      <EditorialReveal direction="fromRight" delay={0.1} className="space-y-6 lg:col-span-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.06em] text-accent-warm-ink">
            <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
            <span>{doctorName}</span>
          </div>
          <h2 className="type-h2">{t('title')}</h2>
          <p className="text-base font-medium leading-relaxed text-primary">{t('lead')}</p>
          <p className="max-w-[60ch] text-base leading-relaxed text-ink-secondary">{t('body')}</p>
        </div>

        <ul className="space-y-3 border-t border-hairline pt-5 text-sm text-ink">
          <li className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-warm-subtle text-accent-warm-ink">
              <Award className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="pt-0.5 font-medium">{t('badge1')}</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="pt-0.5 font-medium">{t('badge2')}</span>
          </li>
        </ul>

        <div className="pt-1">
          <Button asChild variant="secondary" size="lg">
            <Link href="/about">
              {t('cta')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </EditorialReveal>
    </div>
  );
}
