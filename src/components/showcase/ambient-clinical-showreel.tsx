'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Pause, Play, Volume2, VolumeX } from 'lucide-react';

export interface AmbientClinicalShowreelLabels {
  videoAriaLabel: string;
  unmuteLabel: string;
  muteLabel: string;
  pauseLabel: string;
  playLabel: string;
  watchOnInstagram: string;
}

interface AmbientClinicalShowreelProps {
  videoSrc: string;
  posterSrc: string | null;
  instagramUrl: string;
  labels: AmbientClinicalShowreelLabels;
}

export function AmbientClinicalShowreel({
  videoSrc,
  posterSrc,
  instagramUrl,
  labels,
}: AmbientClinicalShowreelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      video.pause();
      const frame = window.requestAnimationFrame(() => setIsPlaying(false));
      return () => window.cancelAnimationFrame(frame);
    }

    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setIsPlaying(false);
      });
    }
  }, [videoSrc]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.paused) {
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
      setIsPlaying(true);
    }
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  return (
    <div
      data-testid="ambient-clinical-showreel"
      className="group relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-accent-warm-border bg-cinema shadow-[0_20px_44px_-18px_rgba(8,34,54,0.22)]"
    >
      <video
        ref={videoRef}
        src={videoSrc}
        poster={posterSrc ?? undefined}
        autoPlay
        muted={isMuted}
        loop
        playsInline
        preload="metadata"
        aria-label={labels.videoAriaLabel}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className="h-full w-full object-cover object-center"
      />

      {/* Quiet bottom scrim for legibility of corner controls */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-cinema/45 backdrop-blur-[1px]"
        style={{
          maskImage: 'linear-gradient(to top, black 25%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to top, black 25%, transparent 100%)',
        }}
        aria-hidden="true"
      />

      {/* Minimal Quiet-Luxury Corner Controls */}
      <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMute}
            data-testid="showreel-mute-toggle"
            aria-label={isMuted ? labels.unmuteLabel : labels.muteLabel}
            aria-pressed={!isMuted}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-on-anchor/25 bg-cinema/80 px-2.5 text-xs font-medium text-on-anchor backdrop-blur-xs transition-colors hover:border-accent-warm/70 hover:bg-cinema focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
            )}
            <span>{isMuted ? labels.unmuteLabel : labels.muteLabel}</span>
          </button>

          <button
            type="button"
            onClick={togglePlay}
            data-testid="showreel-play-toggle"
            aria-label={isPlaying ? labels.pauseLabel : labels.playLabel}
            aria-pressed={!isPlaying}
            className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border border-on-anchor/25 bg-cinema/80 text-on-anchor backdrop-blur-xs transition-colors hover:border-accent-warm/70 hover:bg-cinema focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
          </button>
        </div>

        <a
          href={instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="showreel-instagram-link"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-on-anchor/20 bg-cinema/75 px-2.5 text-xs font-medium text-on-anchor/90 backdrop-blur-xs transition-colors hover:border-accent-warm/70 hover:text-on-anchor focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm"
        >
          <span>{labels.watchOnInstagram}</span>
          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
