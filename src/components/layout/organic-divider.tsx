import { cn } from '@/lib/utils';

export type OrganicDividerVariant = 'wave' | 'arch' | 'slant-soft';
export type OrganicDividerSurface = 'canvas' | 'surface-subtle' | 'petrol';

interface OrganicDividerProps {
  variant?: OrganicDividerVariant;
  from: OrganicDividerSurface;
  to: OrganicDividerSurface;
  flip?: boolean;
  accentHairline?: boolean;
  className?: string;
}

const SURFACE_BG: Record<OrganicDividerSurface, string> = {
  canvas: 'bg-canvas',
  'surface-subtle': 'bg-surface-subtle',
  petrol: 'bg-cinema',
};

const SURFACE_FILL: Record<OrganicDividerSurface, string> = {
  canvas: 'fill-canvas',
  'surface-subtle': 'fill-surface-subtle',
  petrol: 'fill-cinema',
};

const CURVE_PATHS: Record<OrganicDividerVariant, { fill: string; stroke: string }> = {
  wave: {
    fill: 'M0,30 C340,56 700,6 1080,30 C1260,42 1365,36 1440,26 L1440,62 L0,62 Z',
    stroke: 'M0,30 C340,56 700,6 1080,30 C1260,42 1365,36 1440,26',
  },
  arch: {
    fill: 'M0,50 Q720,-4 1440,50 L1440,62 L0,62 Z',
    stroke: 'M0,50 Q720,-4 1440,50',
  },
  'slant-soft': {
    fill: 'M0,48 C480,46 960,18 1440,10 L1440,62 L0,62 Z',
    stroke: 'M0,48 C480,46 960,18 1440,10',
  },
};

/**
 * Ultra-subtle architectural SVG curve divider that melts adjacent surface tones
 * together without harsh 90-degree horizontal cuts or horizontal overflow.
 */
export function OrganicDivider({
  variant = 'wave',
  from,
  to,
  flip = false,
  accentHairline = true,
  className,
}: OrganicDividerProps) {
  const path = CURVE_PATHS[variant];

  return (
    <div
      aria-hidden="true"
      data-organic-divider={variant}
      data-divider-from={from}
      data-divider-to={to}
      className={cn(
        'pointer-events-none relative -my-px w-full overflow-hidden leading-none select-none',
        SURFACE_BG[from],
        className
      )}
    >
      <svg
        viewBox="0 0 1440 60"
        preserveAspectRatio="none"
        className={cn('block h-9 w-full sm:h-11 lg:h-14', flip && '-scale-x-100')}
        focusable="false"
      >
        <path d={path.fill} className={SURFACE_FILL[to]} />
        {accentHairline && (
          <path
            d={path.stroke}
            fill="none"
            vectorEffect="non-scaling-stroke"
            className="stroke-accent-warm/30"
            strokeWidth="1.25"
          />
        )}
      </svg>
    </div>
  );
}
