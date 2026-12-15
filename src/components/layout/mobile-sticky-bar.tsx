'use client';

import { Calendar, MessageCircle, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface MobileStickyBarProps {
  phoneHref: string;
  whatsappDigits: string;
}

export function MobileStickyBar({ phoneHref, whatsappDigits }: MobileStickyBarProps) {
  const t = useTranslations('stickyBar');
  const pathname = usePathname();
  const isBookPage = pathname === '/book' || pathname.startsWith('/book/');
  const whatsappUrl = `https://wa.me/${whatsappDigits}`;

  return (
    <div
      data-testid="mobile-sticky-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas px-2.5 py-2 shadow-[0_-2px_10px_rgba(17,24,39,0.06)] min-[375px]:px-3 md:hidden"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      <div
        className={cn(
          'mx-auto grid max-w-md gap-1.5 min-[375px]:gap-2',
          isBookPage
            ? 'grid-cols-2'
            : 'grid-cols-[minmax(0,0.88fr)_minmax(0,1.02fr)_minmax(0,1.22fr)]'
        )}
      >
        <a
          href={phoneHref}
          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-surface-subtle min-[375px]:gap-1.5 min-[375px]:px-2 min-[375px]:text-xs"
        >
          <Phone className="h-3.5 w-3.5 shrink-0 text-primary min-[375px]:h-4 min-[375px]:w-4" />
          <span className="whitespace-nowrap">{t('call')}</span>
        </a>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-surface-subtle min-[375px]:gap-1.5 min-[375px]:px-2 min-[375px]:text-xs"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-primary min-[375px]:h-4 min-[375px]:w-4" />
          <span className="whitespace-nowrap">{t('whatsapp')}</span>
        </a>

        {!isBookPage && (
          <Link
            href="/book"
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[var(--radius-md)] bg-primary px-1.5 text-[11px] font-medium text-on-primary transition-colors hover:bg-primary-hover active:bg-primary-active min-[375px]:gap-1.5 min-[375px]:px-2 min-[375px]:text-xs"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0 min-[375px]:h-4 min-[375px]:w-4" />
            <span className="whitespace-nowrap">{t('book')}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
