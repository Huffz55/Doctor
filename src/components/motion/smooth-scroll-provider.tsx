'use client';

import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { usePathname } from 'next/navigation';

const HEADER_SCROLL_OFFSET = -96;

export function SmoothScrollProvider() {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const destroyLenis = () => {
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
      }
    };

    const mountLenis = () => {
      if (mediaQuery.matches) {
        destroyLenis();
        return;
      }
      if (lenisRef.current) return;

      lenisRef.current = new Lenis({
        lerp: 0.085,
        duration: 1.15,
        smoothWheel: true,
        touchMultiplier: 1.5,
        wheelMultiplier: 0.95,
        autoRaf: true,
        anchors: { offset: HEADER_SCROLL_OFFSET },
        stopInertiaOnNavigate: true,
        respectReducedMotion: true,
      });
    };

    mountLenis();

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        destroyLenis();
      } else {
        mountLenis();
      }
    };

    mediaQuery.addEventListener('change', handleMotionChange);

    return () => {
      mediaQuery.removeEventListener('change', handleMotionChange);
      destroyLenis();
    };
  }, []);

  useEffect(() => {
    const hash = window.location.hash;

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      if (!hash) return;
    }

    const lenis = lenisRef.current;

    if (hash && hash.length > 1) {
      const targetId = decodeURIComponent(hash.slice(1));
      const frameId = window.requestAnimationFrame(() => {
        const target = document.getElementById(targetId);
        if (!target) return;

        if (lenis) {
          lenis.scrollTo(target, { offset: HEADER_SCROLL_OFFSET });
        } else {
          target.scrollIntoView();
        }
      });

      return () => window.cancelAnimationFrame(frameId);
    }

    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    }
  }, [pathname]);

  return null;
}
