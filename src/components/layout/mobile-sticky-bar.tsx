'use client';

import { Calendar, MessageCircle, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

interface MobileStickyBarProps {
  phoneHref: string;
  whatsappDigits: string;
}

export function MobileStickyBar({ phoneHref, whatsappDigits }: MobileStickyBarProps) {
  const t = useTranslations('stickyBar');
  const whatsappUrl = `https://wa.me/${whatsappDigits}`;

  return (
    <div
      data-testid="mobile-sticky-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas/96 px-3 py-2 shadow-[0_-2px_10px_rgba(17,24,39,0.05)] backdrop-blur-[2px] md:hidden"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
        <a
          href={phoneHref}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-2 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
        >
          <Phone className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate">{t('call')}</span>
        </a>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-2 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
        >
          <MessageCircle className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate">{t('whatsapp')}</span>
        </a>

        <Link
          href="/book"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-primary px-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover active:bg-primary-active"
        >
          <Calendar className="h-4 w-4 shrink-0" />
          <span className="truncate">{t('book')}</span>
        </Link>
      </div>
    </div>
  );
}
