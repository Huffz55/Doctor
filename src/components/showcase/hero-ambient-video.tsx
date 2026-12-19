'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play } from 'lucide-react';

interface HeroAmbientVideoProps {
  videoSrc: string;
  posterSrc: string;
  backdropAlt: string;
  pauseLabel: string;
  playLabel: string;
}

export function HeroAmbientVideo({
  videoSrc,
  posterSrc,
  backdropAlt,
  pauseLabel,
  playLabel,
}: HeroAmbientVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scrollYRef = useRef(0);
  const hiddenByScrollRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [hiddenByScroll, setHiddenByScroll] = useState(false);

  useEffect(() => {
    const syncScroll = () => {
      rafIdRef.current = null;
      const currentY = Math.max(window.scrollY, 0);
      scrollYRef.current = currentY;
      const nextHidden = currentY > 40;
      if (nextHidden !== hiddenByScrollRef.current) {
        hiddenByScrollRef.current = nextHidden;
        setHiddenByScroll(nextHidden);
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

  const handleToggle = () => {
    if (hiddenByScroll) return;
    const video = videoRef.current;
    if (!video) return;
    if (isPaused || video.paused) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
      setIsPaused(false);
    } else {
      video.pause();
      setIsPaused(true);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="hero-video-toggle"
        data-hidden={hiddenByScroll ? 'true' : 'false'}
        aria-label={isPaused ? playLabel : pauseLabel}
        aria-pressed={isPaused}
        aria-hidden={hiddenByScroll}
        tabIndex={hiddenByScroll ? -1 : 0}
        disabled={hiddenByScroll}
        onClick={handleToggle}
        className="hero-video-toggle absolute right-4 top-20 z-20 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-on-anchor/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-anchor sm:right-6 sm:top-20 lg:right-8 lg:top-22 motion-reduce:hidden"
      >
        {isPaused ? (
          <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" aria-hidden="true" />
        ) : (
          <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
        )}
      </button>

      {/* Full-Bleed Ambient Clinic Video Background + Balanced Light Editorial Petrol Scrim (z-0) */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <video
          ref={videoRef}
          data-testid="hero-bg-video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={posterSrc}
          aria-hidden="true"
          className="h-full w-full object-cover object-[68%_center] md:object-center motion-reduce:hidden"
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
        <Image
          src="/images/showcase/hero-backdrop.jpg"
          alt={backdropAlt}
          fill
          sizes="100vw"
          className="hidden h-full w-full object-cover object-[68%_center] md:object-center motion-reduce:block"
        />
        <div className="hero-editorial-scrim absolute inset-0" aria-hidden="true" />
      </div>
    </>
  );
}
