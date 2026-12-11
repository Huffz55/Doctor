'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ExternalLink, Play } from 'lucide-react';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate } from '@/lib/i18n/format-date';
import { cn } from '@/lib/utils';
import type { MediaAppearanceDTO } from '@/modules/clinical-cms';

interface MediaPosterCardProps {
  media: MediaAppearanceDTO;
  locale: Locale;
  posterSrc: string | null;
  watchLabel: string;
  playLabel?: string;
  watchOnYoutubeLabel?: string;
  tone?: 'light' | 'dark';
}

export function MediaPosterCard({
  media,
  locale,
  posterSrc,
  watchLabel,
  playLabel = watchLabel,
  watchOnYoutubeLabel = watchLabel,
  tone = 'light',
}: MediaPosterCardProps) {
  const [playing, setPlaying] = useState(false);
  const canEmbed = Boolean(media.embedUrl);
  const isDark = tone === 'dark';
  const formattedDate = media.publishedAt
    ? formatHumanDate(media.publishedAt, locale, { includeYear: true })
    : null;

  const containerClass = isDark
    ? 'group flex h-full flex-col overflow-hidden rounded-2xl border border-on-anchor/15 bg-cinema/68 text-on-anchor backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-accent-warm/65 hover:shadow-[0_24px_48px_-18px_rgba(0,0,0,0.55)]'
    : 'group flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35';

  const mediaFrameClass = isDark
    ? 'relative aspect-video w-full overflow-hidden border-b border-on-anchor/12 bg-cinema'
    : 'relative aspect-video w-full overflow-hidden border-b border-hairline bg-anchor';

  const cardBody = (
    <div className="flex flex-1 flex-col justify-between gap-5 p-6">
      <div className="space-y-2.5">
        {formattedDate && (
          <span
            className={cn(
              'font-mono text-xs font-medium tabular-nums',
              isDark ? 'text-on-anchor-muted' : 'text-ink-muted'
            )}
          >
            {formattedDate}
          </span>
        )}
        <h3
          className={cn(
            'font-serif text-lg font-medium leading-snug transition-colors',
            isDark
              ? 'text-on-anchor group-hover:text-accent-warm-border'
              : 'text-ink group-hover:text-primary'
          )}
        >
          {media.title}
        </h3>
        {media.summary && (
          <p
            className={cn(
              'text-sm leading-relaxed',
              isDark ? 'text-on-anchor/80' : 'text-ink-secondary'
            )}
          >
            {media.summary}
          </p>
        )}
      </div>
      {canEmbed ? (
        <a
          href={media.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium transition-colors hover:underline',
            isDark
              ? 'border-t border-on-anchor/12 pt-3.5 text-accent-warm-border hover:text-on-anchor'
              : 'text-primary'
          )}
        >
          {watchOnYoutubeLabel}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      ) : (
        <span
          className={cn(
            'inline-flex items-center gap-1.5 text-sm font-medium',
            isDark ? 'border-t border-on-anchor/12 pt-3.5 text-accent-warm-border' : 'text-primary'
          )}
        >
          {watchLabel}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      )}
    </div>
  );

  const posterOverlay = (
    <>
      {posterSrc && (
        <Image
          src={posterSrc}
          alt={media.title}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      )}
      {isDark && (
        <span className="reel-card-scrim pointer-events-none absolute inset-0" aria-hidden="true" />
      )}
      <span
        className={cn(
          'absolute inset-0 flex items-center justify-center transition-colors',
          isDark ? 'bg-cinema/20 group-hover:bg-cinema/30' : 'bg-anchor/25 group-hover:bg-anchor/35'
        )}
      >
        <span
          className={cn(
            'flex h-14 w-14 items-center justify-center rounded-full shadow-md transition-all duration-200 group-hover:scale-105',
            isDark
              ? 'border border-accent-warm/70 bg-cinema/82 text-accent-warm-border backdrop-blur-xs group-hover:border-accent-warm group-hover:bg-accent-warm group-hover:text-cinema'
              : 'bg-canvas text-primary shadow-sm'
          )}
        >
          <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
        </span>
      </span>
      <span
        className={cn(
          'absolute left-3.5 top-3.5 text-xs font-medium',
          isDark
            ? 'rounded-full border border-on-anchor/20 bg-cinema/82 px-3 py-1 text-on-anchor backdrop-blur-xs'
            : 'rounded-[var(--radius-sm)] bg-canvas px-2 py-0.5 text-ink'
        )}
      >
        {media.outletName}
      </span>
    </>
  );

  if (canEmbed) {
    return (
      <div className={containerClass}>
        <div className={mediaFrameClass}>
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
              {posterOverlay}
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
      className={containerClass}
    >
      <div className={mediaFrameClass}>{posterOverlay}</div>
      {cardBody}
    </a>
  );
}
