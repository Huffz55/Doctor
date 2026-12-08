'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AnnouncementTone } from '@/modules/site-config';

interface AnnouncementBannerProps {
  text: string;
  tone: AnnouncementTone;
  dismissLabel: string;
}

const DISMISS_EVENT = 'clinic-announcement-dismiss';

function subscribeToDismiss(callback: () => void): () => void {
  window.addEventListener(DISMISS_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(DISMISS_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export function AnnouncementBanner({ text, tone, dismissLabel }: AnnouncementBannerProps) {
  const storageKey = `clinic_announcement_dismissed:${tone}:${text}`;

  const getSnapshot = useCallback(() => {
    try {
      return window.sessionStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  }, [storageKey]);

  const dismissed = useSyncExternalStore(subscribeToDismiss, getSnapshot, () => false);

  const trimmed = text.trim();
  if (!trimmed || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.sessionStorage.setItem(storageKey, '1');
      window.dispatchEvent(new Event(DISMISS_EVENT));
    } catch {
      // Ignore storage write failures
    }
  };

  const isWarning = tone === 'warning';

  return (
    <div
      role="status"
      data-testid="clinic-announcement-banner"
      data-tone={tone}
      className={cn(
        'border-b text-xs sm:text-sm',
        isWarning
          ? 'border-warning-fg/20 bg-warning-bg text-warning-fg'
          : 'border-primary-border bg-primary-subtle text-primary'
      )}
    >
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          {isWarning ? (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <p className="truncate font-medium leading-snug">{trimmed}</p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={dismissLabel}
          className={cn(
            'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] transition-colors',
            isWarning
              ? 'text-warning-fg/80 hover:bg-warning-fg/10 hover:text-warning-fg'
              : 'text-primary/80 hover:bg-primary/10 hover:text-primary'
          )}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
