'use client';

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
    return {
      fill: isActive ? 'var(--color-primary)' : 'var(--color-surface-backdrop)',
      stroke: isActive ? 'var(--color-primary-hover)' : 'var(--color-border-strong)',
      strokeWidth: isActive ? 1.5 : 1.15,
      transition: 'fill 150ms ease, stroke 150ms ease',
    };
  };

  const interactiveProps = (regionValue: string, viewPrefix: string) => {
    const label = resolveBodyRegionLabel(regionValue, locale);
    const isActive = activeSet.has(regionValue);
    if (readOnly) {
      return {
        'data-region': regionValue,
        'data-selected': isActive ? 'true' : 'false',
      };
    }
    return {
      role: 'checkbox' as const,
      tabIndex: 0,
      'aria-checked': isActive,
      'aria-label': `${viewPrefix} · ${label}`,
      'data-region': regionValue,
      'data-selected': isActive ? 'true' : 'false',
      onClick: () => toggleRegion(regionValue),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleRegion(regionValue);
        }
      },
      className: 'cursor-pointer outline-none hover:opacity-85 focus-visible:opacity-90',
    };
  };

  const visibleRegions = includeWidespread
    ? BODY_MAP_REGIONS
    : BODY_MAP_REGIONS.filter((r) => r.value !== 'widespread');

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
        {/* Front & Back minimalist Swiss SVG silhouettes */}
        <div
          className={cn(
            'grid grid-cols-2 gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas p-3',
            compact ? 'mx-auto w-full max-w-[240px]' : 'md:col-span-5'
          )}
        >
          {/* FRONT SILHOUETTE */}
          <div className="flex flex-col items-center gap-1.5">
            <svg
              viewBox="0 0 120 260"
              className={cn('w-full', compact ? 'max-h-[145px]' : 'max-h-[215px]')}
              role="img"
              aria-label={frontLabel}
            >
              {/* Scalp / Crown */}
              <path
                d="M44 26 C44 13 51 8 60 8 C69 8 76 13 76 26 C70 22 50 22 44 26 Z"
                style={regionStyle('scalp')}
                {...interactiveProps('scalp', frontLabel)}
              />
              {/* Face */}
              <path
                d="M44 26 C50 22 70 22 76 26 C77 37 72 48 60 49 C48 48 43 37 44 26 Z"
                style={regionStyle('face')}
                {...interactiveProps('face', frontLabel)}
              />
              {/* Neck */}
              <path
                d="M52 49 L68 49 L70 61 L50 61 Z"
                style={regionStyle('neck')}
                {...interactiveProps('neck', frontLabel)}
              />
              {/* Chest & Abdomen */}
              <path
                d="M37 64 Q60 59 83 64 L80 129 Q60 135 40 129 Z"
                style={regionStyle('chest_abdomen')}
                {...interactiveProps('chest_abdomen', frontLabel)}
              />
              {/* Left Arm & Hand (viewer left) */}
              <path
                d="M36 65 L23 73 L14 132 L21 141 L28 134 L34 94 L38 78 Z"
                style={regionStyle('arms_hands')}
                {...interactiveProps('arms_hands', frontLabel)}
              />
              {/* Right Arm & Hand (viewer right) */}
              <path
                d="M84 65 L97 73 L106 132 L99 141 L92 134 L86 94 L82 78 Z"
                style={regionStyle('arms_hands')}
                {...interactiveProps('arms_hands', frontLabel)}
              />
              {/* Left Leg & Foot */}
              <path
                d="M41 132 L58 134 L55 236 L44 247 L37 244 L40 232 Z"
                style={regionStyle('legs_feet')}
                {...interactiveProps('legs_feet', frontLabel)}
              />
              {/* Right Leg & Foot */}
              <path
                d="M79 132 L62 134 L65 236 L76 247 L83 244 L80 232 Z"
                style={regionStyle('legs_feet')}
                {...interactiveProps('legs_feet', frontLabel)}
              />
              {/* Subtle Nails Indicators on hands */}
              <circle
                cx="18"
                cy="141"
                r="4"
                style={regionStyle('nails')}
                {...interactiveProps('nails', frontLabel)}
              />
              <circle
                cx="102"
                cy="141"
                r="4"
                style={regionStyle('nails')}
                {...interactiveProps('nails', frontLabel)}
              />
            </svg>
            <span className="text-[11px] font-medium text-ink-muted">{frontLabel}</span>
          </div>

          {/* BACK SILHOUETTE */}
          <div className="flex flex-col items-center gap-1.5">
            <svg
              viewBox="0 0 120 260"
              className={cn('w-full', compact ? 'max-h-[145px]' : 'max-h-[215px]')}
              role="img"
              aria-label={backLabel}
            >
              {/* Back of Head / Scalp */}
              <path
                d="M44 27 C44 13 51 8 60 8 C69 8 76 13 76 27 C76 38 71 47 60 48 C49 47 44 38 44 27 Z"
                style={regionStyle('scalp')}
                {...interactiveProps('scalp', backLabel)}
              />
              {/* Back of Neck */}
              <path
                d="M52 48 L68 48 L70 61 L50 61 Z"
                style={regionStyle('neck')}
                {...interactiveProps('neck', backLabel)}
              />
              {/* Upper & Lower Back */}
              <path
                d="M37 64 Q60 59 83 64 L80 129 Q60 135 40 129 Z"
                style={regionStyle('back')}
                {...interactiveProps('back', backLabel)}
              />
              {/* Back Left Arm */}
              <path
                d="M36 65 L23 73 L14 132 L21 141 L28 134 L34 94 L38 78 Z"
                style={regionStyle('arms_hands')}
                {...interactiveProps('arms_hands', backLabel)}
              />
              {/* Back Right Arm */}
              <path
                d="M84 65 L97 73 L106 132 L99 141 L92 134 L86 94 L82 78 Z"
                style={regionStyle('arms_hands')}
                {...interactiveProps('arms_hands', backLabel)}
              />
              {/* Back Left Leg */}
              <path
                d="M41 132 L58 134 L55 236 L44 247 L37 244 L40 232 Z"
                style={regionStyle('legs_feet')}
                {...interactiveProps('legs_feet', backLabel)}
              />
              {/* Back Right Leg */}
              <path
                d="M79 132 L62 134 L65 236 L76 247 L83 244 L80 232 Z"
                style={regionStyle('legs_feet')}
                {...interactiveProps('legs_feet', backLabel)}
              />
            </svg>
            <span className="text-[11px] font-medium text-ink-muted">{backLabel}</span>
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
