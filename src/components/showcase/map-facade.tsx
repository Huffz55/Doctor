'use client';

import { useState } from 'react';
import { ExternalLink, Map, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MapFacadeProps {
  clinicName: string;
  fullAddress: string;
  coordinatesLabel: string;
  mapEmbedUrl: string | null;
  mapDirectionsUrl: string;
  labels: {
    previewLabel: string;
    loadMap: string;
    loadHint: string;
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

  if (loaded && mapEmbedUrl) {
    return (
      <div className="h-[360px] w-full overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle lg:h-full lg:min-h-[420px]">
        <iframe
          src={mapEmbedUrl}
          title={clinicName}
          referrerPolicy="no-referrer-when-downgrade"
          className="h-full w-full"
        />
      </div>
    );
  }

  return (
    <div
      data-testid="contact-map-facade"
      className="relative flex min-h-[360px] flex-col justify-between overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle p-6 sm:p-8 lg:h-full lg:min-h-[420px]"
    >
      {/* Subtle architectural Swiss grid hairlines */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-45">
        <div className="absolute inset-x-0 top-1/3 border-t border-hairline" />
        <div className="absolute inset-x-0 top-2/3 border-t border-hairline" />
        <div className="absolute inset-y-0 left-1/3 border-l border-hairline" />
        <div className="absolute inset-y-0 left-2/3 border-l border-hairline" />
      </div>

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-primary">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {labels.previewLabel}
        </span>
        <span className="rounded-[var(--radius-sm)] border border-hairline bg-canvas px-2.5 py-1 font-mono text-xs text-ink-muted tabular-nums">
          {coordinatesLabel}
        </span>
      </div>

      <div className="relative my-8 flex flex-col items-start gap-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 shadow-[0_4px_14px_-4px_rgba(17,24,39,0.06)]">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary-border bg-primary-subtle text-primary">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h3 className="font-serif text-xl font-medium text-ink">{clinicName}</h3>
            <p className="text-sm text-ink-secondary">{fullAddress}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {mapEmbedUrl && (
            <Button type="button" onClick={() => setLoaded(true)}>
              <Map className="h-4 w-4" aria-hidden="true" />
              {labels.loadMap}
            </Button>
          )}
          <Button asChild variant="secondary">
            <a href={mapDirectionsUrl} target="_blank" rel="noopener noreferrer">
              {labels.getDirections}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>

      <p className="relative text-xs text-ink-muted">{labels.loadHint}</p>
    </div>
  );
}
