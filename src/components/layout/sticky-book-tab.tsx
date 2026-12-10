'use client';

import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { EDITORIAL_EASE } from '@/components/motion/editorial-reveal';

/**
 * Derma Medical Clinic–inspired vertical right-edge booking tab on desktop (`lg:`).
 * Slides in gently after scrolling past the opening hero fold and hides on `/book`.
 */
export function StickyBookTab() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);

  const isBookingRoute = pathname === '/book' || pathname.startsWith('/book/');

  useEffect(() => {
    if (isBookingRoute) return;
    const onScroll = () => {
      setVisible(window.scrollY > 240);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isBookingRoute]);

  if (isBookingRoute) return null;

  return (
    <motion.div
      initial={false}
      animate={visible ? { x: 0, opacity: 1 } : { x: prefersReducedMotion ? 0 : 72, opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.01 : 0.45, ease: EDITORIAL_EASE }}
      className="pointer-events-none fixed right-0 top-1/2 z-30 hidden -translate-y-1/2 lg:block"
      aria-hidden={!visible}
    >
      <Link
        href="/book"
        tabIndex={visible ? 0 : -1}
        data-testid="sticky-book-tab"
        className="pointer-events-auto group flex flex-col items-center gap-3 rounded-l-xl border border-r-0 border-accent-warm/40 bg-primary px-3 py-5 text-on-primary shadow-[0_12px_32px_-8px_rgba(8,34,54,0.38)] transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm"
      >
        <span
          className="h-1.5 w-1.5 rounded-full bg-accent-warm transition-transform duration-200 group-hover:scale-125"
          aria-hidden="true"
        />
        <span className="vertical-tab-text text-xs font-medium tracking-[0.14em] uppercase">
          {t('book')}
        </span>
        <Calendar className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
      </Link>
    </motion.div>
  );
}
