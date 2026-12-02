// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import {
  buildActiveBandPlan,
  SurfaceBandStack,
  type BandDescriptor,
} from '@/components/layout/surface-band';

describe('Plug-and-Play SurfaceBand alternating rhythm engine', () => {
  it('filters out disabled/empty sections and strictly alternates canvas and surface-subtle with zero adjacent duplicates', () => {
    const descriptors: BandDescriptor[] = [
      { id: 'specialties', enabled: true, content: <div>Specialties</div> },
      { id: 'devices', enabled: false, content: <div>Disabled Devices</div> },
      { id: 'before-after', enabled: false, content: <div>Disabled Cases</div> },
      { id: 'reviews', enabled: true, content: <div>Reviews</div> },
      { id: 'guides', enabled: true, content: <div>Guides</div> },
      { id: 'faq', enabled: true, content: <div>FAQ</div> },
    ];

    const plan = buildActiveBandPlan(descriptors, 'surface-subtle');
    expect(plan.map((p) => p.id)).toEqual(['specialties', 'reviews', 'guides', 'faq']);
    expect(plan.map((p) => p.tone)).toEqual([
      'surface-subtle',
      'canvas',
      'surface-subtle',
      'canvas',
    ]);

    const { container, queryByText } = render(
      <SurfaceBandStack bands={descriptors} startTone="surface-subtle" />
    );

    expect(queryByText('Disabled Devices')).toBeNull();
    expect(queryByText('Disabled Cases')).toBeNull();

    const sections = Array.from(container.querySelectorAll('section[data-band-id]'));
    expect(sections).toHaveLength(4);
    for (let i = 1; i < sections.length; i++) {
      expect(sections[i]!.getAttribute('data-surface-tone')).not.toBe(
        sections[i - 1]!.getAttribute('data-surface-tone')
      );
    }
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
