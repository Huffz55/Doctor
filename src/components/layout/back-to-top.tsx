'use client';

import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { ArrowUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

export function BackToTop() {
  const t = useTranslations('footer');
  const scrollYRef = useRef(0);
  const visibleRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const syncScroll = () => {
      rafIdRef.current = null;
      const currentY = Math.max(window.scrollY, 0);
      scrollYRef.current = currentY;
      const nextVisible = currentY > 420;
      if (nextVisible !== visibleRef.current) {
        visibleRef.current = nextVisible;
        setVisible(nextVisible);
      }
    };

    const onScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(syncScroll);
    };

    syncScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (!visible) return null;

  const handleBackToTop = () => {
    const lenis = Lenis.get(document.documentElement);
    if (lenis) {
      lenis.scrollTo(0);
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={handleBackToTop}
      aria-label={t('backToTop')}
      title={t('backToTop')}
      className={cn(
        'fixed bottom-20 right-4 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-canvas text-ink-secondary shadow-[0_4px_14px_-4px_rgba(17,24,39,0.08)] transition-all duration-150 hover:-translate-y-0.5 hover:border-primary hover:text-primary cursor-pointer md:bottom-6 md:right-6'
      )}
    >
      <ArrowUp className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
