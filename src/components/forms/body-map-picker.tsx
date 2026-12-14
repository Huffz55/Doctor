'use client';

import { useState } from 'react';
import type { Locale, LocalizedText } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { cn } from '@/lib/utils';

export interface BodyRegionDefinition {
  value: string;
  label: LocalizedText;
  isSilhouetteRegion?: boolean;
}

export const BODY_MAP_REGIONS: readonly BodyRegionDefinition[] = [
  {
    value: 'face',
    label: { az: 'Üz', ru: 'Лицо', en: 'Face' },
    isSilhouetteRegion: true,
  },
  {
    value: 'scalp',
    label: { az: 'Baş dərisi / Saç', ru: 'Кожа головы / Волосы', en: 'Scalp / Hair' },
    isSilhouetteRegion: true,
  },
  {
    value: 'neck',
    label: { az: 'Boyun', ru: 'Шея', en: 'Neck' },
    isSilhouetteRegion: true,
  },
  {
    value: 'chest_abdomen',
    label: { az: 'Sinə və qarın', ru: 'Грудь и живот', en: 'Chest and abdomen' },
    isSilhouetteRegion: true,
  },
  {
    value: 'back',
    label: { az: 'Bel və kürək', ru: 'Спина и поясница', en: 'Back' },
    isSilhouetteRegion: true,
  },
  {
    value: 'arms_hands',
    label: { az: 'Qollar və əllər', ru: 'Руки и кисти', en: 'Arms and hands' },
    isSilhouetteRegion: true,
  },
  {
    value: 'legs_feet',
    label: { az: 'Ayaqlar', ru: 'Ноги и стопы', en: 'Legs and feet' },
    isSilhouetteRegion: true,
  },
  {
    value: 'nails',
    label: { az: 'Dırnaqlar', ru: 'Ногти', en: 'Nails' },
    isSilhouetteRegion: true,
  },
  {
    value: 'mucosal',
    label: { az: 'Həssas nahiyə', ru: 'Деликатная зона', en: 'Sensitive area' },
  },
  {
    value: 'widespread',
    label: {
      az: 'Yayğın, bir neçə nahiyə',
      ru: 'Распространённое, несколько зон',
      en: 'Widespread',
    },
  },
] as const;

const LEGACY_REGION_LABELS: Record<string, LocalizedText> = {
  trunk: { az: 'Gövdə, bel və sinə', ru: 'Туловище, спина и грудь', en: 'Trunk, back and chest' },
  limbs: { az: 'Qollar və ayaqlar', ru: 'Руки и ноги', en: 'Arms and legs' },
};

export function resolveBodyRegionLabel(regionValue: string, locale: Locale = 'az'): string {
  const found = BODY_MAP_REGIONS.find((r) => r.value === regionValue);
  if (found) return resolveLocalized(found.label, locale);
  const legacy = LEGACY_REGION_LABELS[regionValue];
  if (legacy) return resolveLocalized(legacy, locale);
  return regionValue;
}

function expandLegacySelections(selected: string[]): Set<string> {
  const active = new Set(selected);
  if (active.has('trunk')) {
    active.add('chest_abdomen');
    active.add('back');
  }
  if (active.has('limbs')) {
    active.add('arms_hands');
    active.add('legs_feet');
  }
  return active;
}

interface BodyMapPickerProps {
  selected: string[];
  onChange?: (next: string[]) => void;
  locale?: Locale;
  readOnly?: boolean;
  compact?: boolean;
  frontLabel?: string;
  backLabel?: string;
  title?: string;
  hint?: string;
  error?: string;
  includeWidespread?: boolean;
}

export function BodyMapPicker({
  selected,
  onChange,
  locale = 'az',
  readOnly = false,
  compact = false,
  frontLabel = 'Ön görünüş',
  backLabel = 'Arxa görünüş',
  title,
  hint,
  error,
  includeWidespread = true,
}: BodyMapPickerProps) {
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);
  const activeSet = expandLegacySelections(selected);

  const toggleRegion = (regionValue: string) => {
    if (readOnly || !onChange) return;
    if (selected.includes(regionValue)) {
      onChange(selected.filter((item) => item !== regionValue));
    } else {
      onChange([...selected, regionValue]);
    }
  };

  const regionStyle = (regionValue: string): React.CSSProperties => {
    const isActive = activeSet.has(regionValue);
    const isHovered = hoveredRegion === regionValue;
    return {
      fill: isActive
        ? 'var(--color-primary)'
        : isHovered
          ? 'var(--color-primary-border)'
          : 'var(--color-surface-subtle)',
      stroke: isActive
        ? 'var(--color-primary-hover)'
        : isHovered
          ? 'var(--color-primary)'
          : 'var(--color-border-strong)',
      strokeWidth: isActive ? 1.5 : 1.05,
      transition: 'fill 160ms ease, stroke 160ms ease',
    };
  };

  const glowStyle = (regionValue: string): React.CSSProperties => ({
    fill: 'none',
    stroke: 'var(--color-primary)',
    strokeWidth: 4.5,
    strokeLinejoin: 'round',
    pointerEvents: 'none',
    display: activeSet.has(regionValue) ? undefined : 'none',
  });

  const interactiveProps = (regionValue: string, viewPrefix: string) => {
    const label = resolveBodyRegionLabel(regionValue, locale);
    const isActive = activeSet.has(regionValue);
    if (readOnly) {
      return {
        'data-region': regionValue,
        'data-selected': isActive ? 'true' : 'false',
        onMouseEnter: () => setHoveredRegion(regionValue),
        onMouseLeave: () => setHoveredRegion((cur) => (cur === regionValue ? null : cur)),
        className: 'cursor-default outline-none',
      };
    }
    return {
      role: 'checkbox' as const,
      tabIndex: 0,
      'aria-checked': isActive,
      'aria-label': `${viewPrefix} · ${label}`,
      'data-region': regionValue,
      'data-selected': isActive ? 'true' : 'false',
      onMouseEnter: () => setHoveredRegion(regionValue),
      onMouseLeave: () => setHoveredRegion((cur) => (cur === regionValue ? null : cur)),
      onFocus: () => setHoveredRegion(regionValue),
      onBlur: () => setHoveredRegion((cur) => (cur === regionValue ? null : cur)),
      onClick: () => toggleRegion(regionValue),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleRegion(regionValue);
        }
      },
      className: 'cursor-pointer outline-none',
    };
  };

  const visibleRegions = includeWidespread
    ? BODY_MAP_REGIONS
    : BODY_MAP_REGIONS.filter((r) => r.value !== 'widespread');

  const activeTooltipText = hoveredRegion
    ? `${resolveBodyRegionLabel(hoveredRegion, locale)}${
        activeSet.has(hoveredRegion) ? ' · Seçilmiş nahiyə' : ''
      }`
    : selected.length > 0 && readOnly
      ? selected.map((r) => resolveBodyRegionLabel(r, locale)).join(', ')
      : null;

  return (
    <div
      data-testid={readOnly ? 'body-map-readonly' : 'body-map-picker'}
      className={cn(
        'rounded-[var(--radius-md)] border border-hairline bg-surface-subtle/60',
        compact ? 'p-3' : 'p-4 sm:p-5'
      )}
    >
      {(title || hint) && (
        <div className="mb-3 space-y-0.5">
          {title && <p className="text-sm font-medium text-ink">{title}</p>}
          {hint && <p className="text-xs text-ink-secondary">{hint}</p>}
        </div>
      )}

      <div
        className={cn(
          'grid items-start gap-4',
          compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12'
        )}
      >
        {/* Front & Back Modern Minimalist Anatomical Clinical Silhouettes */}
        <div
          className={cn(
            'rounded-[var(--radius-md)] border border-hairline bg-surface-elevated p-3',
            compact ? 'w-full' : 'md:col-span-5'
          )}
        >
          {/* Hover / Active Region Tooltip Strip */}
          <div className="mb-2 flex min-h-[24px] items-center justify-between gap-2 border-b border-hairline/70 pb-1.5">
            <span className="text-[11px] font-medium text-ink-muted">Anatomik xəritə</span>
            {activeTooltipText && (
              <span
                data-testid="body-map-hover-tooltip"
                className="truncate rounded-[var(--radius-sm)] bg-primary-subtle px-2 py-0.5 text-[11px] font-semibold text-primary"
              >
                {activeTooltipText}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* FRONT ANATOMICAL SILHOUETTE */}
            <div className="flex flex-col items-center gap-1.5">
              <svg
                viewBox="0 0 140 290"
                className={cn('w-full', compact ? 'max-h-[168px]' : 'max-h-[228px]')}
                role="img"
                aria-label={frontLabel}
              >
                {/* Subtle clinical axis guide */}
                <line
                  x1="70"
                  y1="10"
                  x2="70"
                  y2="274"
                  stroke="var(--color-hairline)"
                  strokeWidth="0.7"
                  strokeDasharray="2 3"
                />

                {/* Scalp / Crown (glow + shape) */}
                <path
                  d="M53 31 C53 16 60 11 70 11 C80 11 87 16 87 31 C81 25 59 25 53 31 Z"
                  className="clinical-body-glow"
                  style={glowStyle('scalp')}
                />
                <path
                  d="M53 31 C53 16 60 11 70 11 C80 11 87 16 87 31 C81 25 59 25 53 31 Z"
                  style={regionStyle('scalp')}
                  {...interactiveProps('scalp', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('scalp', locale)}</title>
                </path>

                {/* Face */}
                <path
                  d="M53 31 C59 25 81 25 87 31 C88 43 82 55 70 57 C58 55 52 43 53 31 Z"
                  className="clinical-body-glow"
                  style={glowStyle('face')}
                />
                <path
                  d="M53 31 C59 25 81 25 87 31 C88 43 82 55 70 57 C58 55 52 43 53 31 Z"
                  style={regionStyle('face')}
                  {...interactiveProps('face', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('face', locale)}</title>
                </path>

                {/* Neck */}
                <path
                  d="M62 56 C66 58 74 58 78 56 L81 69 C74 72 66 72 59 69 Z"
                  className="clinical-body-glow"
                  style={glowStyle('neck')}
                />
                <path
                  d="M62 56 C66 58 74 58 78 56 L81 69 C74 72 66 72 59 69 Z"
                  style={regionStyle('neck')}
                  {...interactiveProps('neck', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('neck', locale)}</title>
                </path>

                {/* Chest & Abdomen (anatomical shoulder-to-pelvis contour) */}
                <path
                  d="M44 74 C52 69 60 70 70 71 C80 70 88 69 96 74 C94 94 90 108 91 124 C92 135 94 143 92 149 C84 155 76 157 70 157 C64 157 56 155 48 149 C46 143 48 135 49 124 C50 108 46 94 44 74 Z"
                  className="clinical-body-glow"
                  style={glowStyle('chest_abdomen')}
                />
                <path
                  d="M44 74 C52 69 60 70 70 71 C80 70 88 69 96 74 C94 94 90 108 91 124 C92 135 94 143 92 149 C84 155 76 157 70 157 C64 157 56 155 48 149 C46 143 48 135 49 124 C50 108 46 94 44 74 Z"
                  style={regionStyle('chest_abdomen')}
                  {...interactiveProps('chest_abdomen', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('chest_abdomen', locale)}</title>
                </path>

                {/* Left Arm & Hand (viewer left) */}
                <path
                  d="M43 75 C35 79 30 88 28 104 L21 142 C19 150 22 158 27 159 C31 159 34 153 34 144 L40 112 L44 92 Z"
                  className="clinical-body-glow"
                  style={glowStyle('arms_hands')}
                />
                <path
                  d="M43 75 C35 79 30 88 28 104 L21 142 C19 150 22 158 27 159 C31 159 34 153 34 144 L40 112 L44 92 Z"
                  style={regionStyle('arms_hands')}
                  {...interactiveProps('arms_hands', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('arms_hands', locale)}</title>
                </path>

                {/* Right Arm & Hand (viewer right) */}
                <path
                  d="M97 75 C105 79 110 88 112 104 L119 142 C121 150 118 158 113 159 C109 159 106 153 106 144 L100 112 L96 92 Z"
                  className="clinical-body-glow"
                  style={glowStyle('arms_hands')}
                />
                <path
                  d="M97 75 C105 79 110 88 112 104 L119 142 C121 150 118 158 113 159 C109 159 106 153 106 144 L100 112 L96 92 Z"
                  style={regionStyle('arms_hands')}
                  {...interactiveProps('arms_hands', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('arms_hands', locale)}</title>
                </path>

                {/* Left Leg & Foot */}
                <path
                  d="M49 151 C56 156 63 158 68 159 L65 216 C64 238 63 255 62 266 C61 272 52 275 47 271 C44 268 47 261 48 254 L46 212 C45 189 46 168 49 151 Z"
                  className="clinical-body-glow"
                  style={glowStyle('legs_feet')}
                />
                <path
                  d="M49 151 C56 156 63 158 68 159 L65 216 C64 238 63 255 62 266 C61 272 52 275 47 271 C44 268 47 261 48 254 L46 212 C45 189 46 168 49 151 Z"
                  style={regionStyle('legs_feet')}
                  {...interactiveProps('legs_feet', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('legs_feet', locale)}</title>
                </path>

                {/* Right Leg & Foot */}
                <path
                  d="M91 151 C84 156 77 158 72 159 L75 216 C76 238 77 255 78 266 C79 272 88 275 93 271 C96 268 93 261 92 254 L94 212 C95 189 94 168 91 151 Z"
                  className="clinical-body-glow"
                  style={glowStyle('legs_feet')}
                />
                <path
                  d="M91 151 C84 156 77 158 72 159 L75 216 C76 238 77 255 78 266 C79 272 88 275 93 271 C96 268 93 261 92 254 L94 212 C95 189 94 168 91 151 Z"
                  style={regionStyle('legs_feet')}
                  {...interactiveProps('legs_feet', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('legs_feet', locale)}</title>
                </path>

                {/* Nail indicators */}
                <circle
                  cx="26"
                  cy="161"
                  r="4"
                  style={regionStyle('nails')}
                  {...interactiveProps('nails', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('nails', locale)}</title>
                </circle>
                <circle
                  cx="114"
                  cy="161"
                  r="4"
                  style={regionStyle('nails')}
                  {...interactiveProps('nails', frontLabel)}
                >
                  <title>{resolveBodyRegionLabel('nails', locale)}</title>
                </circle>
              </svg>
              <span className="text-[11px] font-medium text-ink-muted">{frontLabel}</span>
            </div>

            {/* BACK ANATOMICAL SILHOUETTE */}
            <div className="flex flex-col items-center gap-1.5">
              <svg
                viewBox="0 0 140 290"
                className={cn('w-full', compact ? 'max-h-[168px]' : 'max-h-[228px]')}
                role="img"
                aria-label={backLabel}
              >
                <line
                  x1="70"
                  y1="10"
                  x2="70"
                  y2="274"
                  stroke="var(--color-hairline)"
                  strokeWidth="0.7"
                  strokeDasharray="2 3"
                />

                {/* Back of Head / Scalp */}
                <path
                  d="M53 33 C53 16 60 11 70 11 C80 11 87 16 87 33 C87 45 81 55 70 56 C59 55 53 45 53 33 Z"
                  className="clinical-body-glow"
                  style={glowStyle('scalp')}
                />
                <path
                  d="M53 33 C53 16 60 11 70 11 C80 11 87 16 87 33 C87 45 81 55 70 56 C59 55 53 45 53 33 Z"
                  style={regionStyle('scalp')}
                  {...interactiveProps('scalp', backLabel)}
                >
                  <title>{resolveBodyRegionLabel('scalp', locale)}</title>
                </path>

                {/* Back of Neck */}
                <path
                  d="M62 56 C66 58 74 58 78 56 L81 69 C74 72 66 72 59 69 Z"
                  className="clinical-body-glow"
                  style={glowStyle('neck')}
                />
                <path
                  d="M62 56 C66 58 74 58 78 56 L81 69 C74 72 66 72 59 69 Z"
                  style={regionStyle('neck')}
                  {...interactiveProps('neck', backLabel)}
                >
                  <title>{resolveBodyRegionLabel('neck', locale)}</title>
                </path>

                {/* Upper & Lower Back */}
                <path
                  d="M44 74 C52 69 60 70 70 71 C80 70 88 69 96 74 C94 94 90 108 91 124 C92 135 94 143 92 149 C84 155 76 157 70 157 C64 157 56 155 48 149 C46 143 48 135 49 124 C50 108 46 94 44 74 Z"
                  className="clinical-body-glow"
                  style={glowStyle('back')}
                />
                <path
                  d="M44 74 C52 69 60 70 70 71 C80 70 88 69 96 74 C94 94 90 108 91 124 C92 135 94 143 92 149 C84 155 76 157 70 157 C64 157 56 155 48 149 C46 143 48 135 49 124 C50 108 46 94 44 74 Z"
                  style={regionStyle('back')}
                  {...interactiveProps('back', backLabel)}
                >
                  <title>{resolveBodyRegionLabel('back', locale)}</title>
                </path>

                {/* Back Left Arm */}
                <path
                  d="M43 75 C35 79 30 88 28 104 L21 142 C19 150 22 158 27 159 C31 159 34 153 34 144 L40 112 L44 92 Z"
                  className="clinical-body-glow"
                  style={glowStyle('arms_hands')}
                />
                <path
                  d="M43 75 C35 79 30 88 28 104 L21 142 C19 150 22 158 27 159 C31 159 34 153 34 144 L40 112 L44 92 Z"
                  style={regionStyle('arms_hands')}
                  {...interactiveProps('arms_hands', backLabel)}
                >
                  <title>{resolveBodyRegionLabel('arms_hands', locale)}</title>
                </path>

                {/* Back Right Arm */}
                <path
                  d="M97 75 C105 79 110 88 112 104 L119 142 C121 150 118 158 113 159 C109 159 106 153 106 144 L100 112 L96 92 Z"
                  className="clinical-body-glow"
                  style={glowStyle('arms_hands')}
                />
                <path
                  d="M97 75 C105 79 110 88 112 104 L119 142 C121 150 118 158 113 159 C109 159 106 153 106 144 L100 112 L96 92 Z"
                  style={regionStyle('arms_hands')}
                  {...interactiveProps('arms_hands', backLabel)}
                >
                  <title>{resolveBodyRegionLabel('arms_hands', locale)}</title>
                </path>

                {/* Back Left Leg */}
                <path
                  d="M49 151 C56 156 63 158 68 159 L65 216 C64 238 63 255 62 266 C61 272 52 275 47 271 C44 268 47 261 48 254 L46 212 C45 189 46 168 49 151 Z"
                  className="clinical-body-glow"
                  style={glowStyle('legs_feet')}
                />
                <path
                  d="M49 151 C56 156 63 158 68 159 L65 216 C64 238 63 255 62 266 C61 272 52 275 47 271 C44 268 47 261 48 254 L46 212 C45 189 46 168 49 151 Z"
                  style={regionStyle('legs_feet')}
                  {...interactiveProps('legs_feet', backLabel)}
                >
                  <title>{resolveBodyRegionLabel('legs_feet', locale)}</title>
                </path>

                {/* Back Right Leg */}
                <path
                  d="M91 151 C84 156 77 158 72 159 L75 216 C76 238 77 255 78 266 C79 272 88 275 93 271 C96 268 93 261 92 254 L94 212 C95 189 94 168 91 151 Z"
                  className="clinical-body-glow"
                  style={glowStyle('legs_feet')}
                />
                <path
                  d="M91 151 C84 156 77 158 72 159 L75 216 C76 238 77 255 78 266 C79 272 88 275 93 271 C96 268 93 261 92 254 L94 212 C95 189 94 168 91 151 Z"
                  style={regionStyle('legs_feet')}
                  {...interactiveProps('legs_feet', backLabel)}
                >
                  <title>{resolveBodyRegionLabel('legs_feet', locale)}</title>
                </path>
              </svg>
              <span className="text-[11px] font-medium text-ink-muted">{backLabel}</span>
            </div>
          </div>
        </div>

        {/* Synchronized readable region tags */}
        {!readOnly && (
          <div className="flex flex-wrap content-start gap-2 md:col-span-7">
            {visibleRegions.map((region) => {
              const isSelected = selected.includes(region.value);
              return (
                <button
                  key={region.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleRegion(region.value)}
                  className={cn(
                    'inline-flex min-h-[42px] cursor-pointer items-center rounded-[var(--radius-md)] border px-3 text-left text-xs font-medium transition-colors sm:text-sm',
                    isSelected
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary hover:bg-primary-subtle hover:text-primary'
                  )}
                >
                  {resolveLocalized(region.label, locale)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
