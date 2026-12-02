import Image from 'next/image';
import { ExternalLink, Play } from 'lucide-react';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { MediaAppearanceDTO } from '@/modules/clinical-cms';

interface MediaPosterCardProps {
  media: MediaAppearanceDTO;
  watchLabel: string;
}

export function MediaPosterCard({ media, watchLabel }: MediaPosterCardProps) {
  const posterSrc = resolveVerifiedPublicAsset(media.thumbnailUrl);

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

      <div className="flex flex-1 flex-col justify-between gap-5 p-6">
        <div className="space-y-2.5">
          <span className="font-mono text-xs text-ink-muted tabular-nums">{media.publishedAt}</span>
          <h3 className="text-base font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
            {media.title}
          </h3>
          {media.summary && (
            <p className="text-sm leading-relaxed text-ink-secondary">{media.summary}</p>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          {watchLabel}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </a>
  );
}
