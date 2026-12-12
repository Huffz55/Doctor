'use client';

import Image from 'next/image';
import { EditorialReveal } from '@/components/motion/editorial-reveal';

interface HeroVisualStageProps {
  portraitSrc: string | null;
  doctorName: string;
  doctorTitle: string;
}

export function HeroVisualStage({ portraitSrc, doctorName, doctorTitle }: HeroVisualStageProps) {
  return (
    <EditorialReveal
      direction="fromBottom"
      immediate
      duration={0.55}
      distance={12}
      className="mx-auto w-full max-w-[360px] sm:max-w-[400px] lg:ml-auto lg:mr-0 lg:max-w-[390px] xl:max-w-[432px]"
    >
      <div className="rounded-sm border border-[var(--border-subtle)] bg-surface-elevated p-2 shadow-[0_24px_60px_-32px_rgba(9,34,53,0.16)] sm:p-2.5">
        <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-sm bg-surface-subtle lg:aspect-auto lg:h-[clamp(290px,48vh,410px)] xl:h-[clamp(320px,50vh,450px)]">
          {portraitSrc ? (
            <Image
              src={portraitSrc}
              alt={`${doctorName} — ${doctorTitle}`}
              fill
              priority
              loading="eager"
              fetchPriority="high"
              sizes="(max-width: 640px) 92vw, (max-width: 1280px) 400px, 448px"
              className="object-cover object-top transition-transform duration-700 ease-out hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-8 text-center">
              <span className="font-serif text-2xl text-ink-muted">{doctorName}</span>
            </div>
          )}
        </div>
      </div>
    </EditorialReveal>
  );
}
