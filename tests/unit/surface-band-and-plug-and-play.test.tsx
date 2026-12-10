// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import {
  buildActiveBandPlan,
  SurfaceBandStack,
  type BandDescriptor,
} from '@/components/layout/surface-band';

describe('Unified architectural canvas & full-bleed band stack', () => {
  it('filters out disabled sections and keeps light bands on one unified canvas without zebra striping while honoring explicit petrol and photo bands', () => {
    const descriptors: BandDescriptor[] = [
      { id: 'ai-showcase', enabled: true, tone: 'petrol', content: <div>AI Showcase</div> },
      { id: 'specialties', enabled: true, content: <div>Specialties</div> },
      { id: 'devices', enabled: false, content: <div>Disabled Devices</div> },
      { id: 'before-after', enabled: false, content: <div>Disabled Cases</div> },
      {
        id: 'first-visit',
        enabled: true,
        tone: 'photo',
        fullBleed: true,
        content: <div>First Visit</div>,
      },
      { id: 'reviews', enabled: true, content: <div>Reviews</div> },
      { id: 'guides', enabled: true, content: <div>Guides</div> },
    ];

    const plan = buildActiveBandPlan(descriptors);
    expect(plan.map((p) => p.id)).toEqual([
      'ai-showcase',
      'specialties',
      'first-visit',
      'reviews',
      'guides',
    ]);
    expect(plan.map((p) => p.tone)).toEqual(['petrol', 'canvas', 'photo', 'canvas', 'canvas']);

    const { container, queryByText } = render(<SurfaceBandStack bands={descriptors} />);

    expect(queryByText('Disabled Devices')).toBeNull();
    expect(queryByText('Disabled Cases')).toBeNull();

    const sections = Array.from(container.querySelectorAll('section[data-band-id]'));
    expect(sections).toHaveLength(5);
    expect(sections[0]!.getAttribute('data-surface-tone')).toBe('petrol');
    expect(sections[1]!.getAttribute('data-surface-tone')).toBe('canvas');
    expect(sections[2]!.getAttribute('data-surface-tone')).toBe('photo');
    expect(sections[3]!.getAttribute('data-surface-tone')).toBe('canvas');
    expect(sections[4]!.getAttribute('data-surface-tone')).toBe('canvas');
  });

  it('returns null when every optional band is disabled (zero empty wrapper whitespace)', () => {
    const { container } = render(
      <SurfaceBandStack
        bands={[
          { id: 'devices', enabled: false, content: <div>Devices</div> },
          { id: 'cases', enabled: false, content: <div>Cases</div> },
        ]}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
