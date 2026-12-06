'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ExternalLink, Play } from 'lucide-react';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import type { MediaAppearanceDTO } from '@/modules/clinical-cms';

interface MediaPosterCardProps {
  media: MediaAppearanceDTO;
  locale: Locale;
  posterSrc: string | null;
  watchLabel: string;
  playLabel?: string;
  watchOnYoutubeLabel?: string;
}

export function MediaPosterCard({
  media,
  locale,
  posterSrc,
  watchLabel,
  playLabel = watchLabel,
  watchOnYoutubeLabel = watchLabel,
}: MediaPosterCardProps) {
  const [playing, setPlaying] = useState(false);
  const canEmbed = Boolean(media.embedUrl);
  const formattedDate = media.publishedAt
    ? formatHumanDate(media.publishedAt, locale, { includeYear: true })
    : null;

  const cardBody = (
    <div className="flex flex-1 flex-col justify-between gap-5 p-6">
      <div className="space-y-2.5">
        {formattedDate && (
          <span className="text-xs font-medium text-ink-muted tabular-nums">{formattedDate}</span>
        )}
        <h3 className="text-base font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
          {media.title}
        </h3>
        {media.summary && (
          <p className="text-sm leading-relaxed text-ink-secondary">{media.summary}</p>
        )}
      </div>
      {canEmbed ? (
        <a
          href={media.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          {watchOnYoutubeLabel}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          {watchLabel}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      )}
    </div>
  );

  if (canEmbed) {
    return (
      <div className="group flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35">
        <div className="relative aspect-video w-full overflow-hidden border-b border-hairline bg-anchor">
          {playing && media.embedUrl ? (
            <iframe
              src={media.embedUrl}
              title={media.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              aria-label={`${playLabel}: ${media.title}`}
              className="relative block h-full w-full cursor-pointer text-left"
            >
              {posterSrc && (
                <Image
                  src={posterSrc}
                  alt={media.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover object-center transition-transform duration-200 group-hover:scale-[1.02]"
                />
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-anchor/25 transition-colors group-hover:bg-anchor/35">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-primary shadow-sm">
                  <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
                </span>
              </span>
              <span className="absolute left-3 top-3 rounded-[var(--radius-sm)] bg-canvas px-2 py-0.5 text-xs font-medium text-ink">
                {media.outletName}
              </span>
            </button>
          )}
        </div>
        {cardBody}
      </div>
    );
  }

  return (
    <a
      href={media.externalUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35"
    >
      <div className="relative aspect-video w-full overflow-hidden border-b border-hairline bg-anchor">
        {posterSrc && (
          <Image
            src={posterSrc}
            alt={media.title}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover object-center transition-transform duration-200 group-hover:scale-[1.02]"
          />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-anchor/25 transition-colors group-hover:bg-anchor/35">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-primary">
            <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
          </span>
        </span>
        <span className="absolute left-3 top-3 rounded-[var(--radius-sm)] bg-canvas px-2 py-0.5 text-xs font-medium text-ink">
          {media.outletName}
        </span>
      </div>

      {cardBody}
    </a>
  );
}
