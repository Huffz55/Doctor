'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, ExternalLink, Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface MapFacadeProps {
  clinicName: string;
  fullAddress: string;
  coordinatesLabel: string;
  mapEmbedUrl: string | null;
  mapDirectionsUrl: string;
  labels: {
    loading: string;
    openInGoogleMaps: string;
    getDirections: string;
  };
}

export function MapFacade({
  clinicName,
  fullAddress,
  coordinatesLabel,
  mapEmbedUrl,
  mapDirectionsUrl,
  labels,
}: MapFacadeProps) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!mapEmbedUrl || loaded) return;
    const fallbackTimer = window.setTimeout(() => setLoaded(true), 4000);
    return () => window.clearTimeout(fallbackTimer);
  }, [mapEmbedUrl, loaded]);

  if (!mapEmbedUrl) {
    return (
      <div
        data-testid="contact-map-facade"
        className="flex min-h-[360px] flex-col justify-between rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle p-6 sm:p-8 lg:h-full lg:min-h-[420px]"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary-border bg-primary-subtle text-primary">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h3 className="font-serif text-xl font-medium text-ink">{clinicName}</h3>
            <p className="text-sm text-ink-secondary">{fullAddress}</p>
            <p className="font-mono text-xs text-ink-muted tabular-nums">{coordinatesLabel}</p>
          </div>
        </div>
        <Button asChild variant="secondary" className="w-fit">
          <a href={mapDirectionsUrl} target="_blank" rel="noopener noreferrer">
            {labels.getDirections}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </Button>
      </div>
    );
  }

  return (
    <div
      data-testid="contact-map-facade"
      className="relative h-[360px] w-full overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle lg:h-full lg:min-h-[440px]"
    >
      <iframe
        src={mapEmbedUrl}
        title={clinicName}
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        onLoad={() => setLoaded(true)}
        className="h-full w-full border-0"
      />

      {/* Shimmer loading skeleton that fades out cleanly once the map loads (with 4s fallback) */}
      <div
        aria-live="polite"
        aria-hidden={loaded}
        className={cn(
          'absolute inset-0 z-10 flex items-center justify-center bg-surface-subtle transition-opacity duration-300',
          loaded ? 'pointer-events-none opacity-0' : 'opacity-100'
        )}
      >
        <div className="clinical-shimmer absolute inset-0" aria-hidden="true" />
        <div className="relative inline-flex items-center gap-2.5 rounded-full border border-hairline bg-canvas px-4 py-2 shadow-[0_4px_14px_-4px_rgba(17,24,39,0.08)]">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          <span className="text-xs font-medium text-ink">{labels.loading}</span>
        </div>
      </div>

      {/* Floating 1-tap GPS directions pill */}
      <a
        href={mapDirectionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute bottom-3 left-3 z-20 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-hairline bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink shadow-[0_4px_14px_-4px_rgba(17,24,39,0.12)] transition-colors hover:border-primary hover:text-primary"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>{labels.openInGoogleMaps}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
      </a>
    </div>
  );
}
