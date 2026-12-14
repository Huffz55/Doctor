import Image from 'next/image';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { ArticleSummaryDTO } from '@/modules/clinical-cms';

interface GuideCardProps {
  article: ArticleSummaryDTO;
  readingTimeLabel: string;
  ctaLabel: string;
  sizes?: string;
}

export function GuideCard({
  article,
  readingTimeLabel,
  ctaLabel,
  sizes = '(max-width: 768px) 100vw, 33vw',
}: GuideCardProps) {
  const coverSrc = resolveVerifiedPublicAsset(article.coverImageUrl);

  return (
    <Link
      href={`/guides/${article.slug}`}
      className="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm bg-surface-backdrop">
        {coverSrc ? (
          <Image
            src={coverSrc}
            alt={article.title}
            fill
            loading="eager"
            sizes={sizes}
            className="object-cover object-[50%_15%] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-ink-muted">
            <BookOpen className="h-8 w-8" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between pt-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="font-medium tracking-wide text-accent-warm-ink uppercase">
              {article.specialtyTitle ?? ''}
            </span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {readingTimeLabel}
            </span>
          </div>
          <h3 className="font-serif text-xl font-medium leading-snug text-ink transition-colors group-hover:text-primary">
            {article.title}
          </h3>
          <p className="line-clamp-3 text-sm leading-relaxed text-ink-secondary">
            {article.excerpt}
          </p>
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 border-t border-hairline pt-3.5 text-sm font-medium text-primary">
          <span>{ctaLabel}</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}
