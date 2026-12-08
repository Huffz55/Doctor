// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { BeforeAfterCard } from '@/components/showcase/before-after-card';
import { ConditionGuideSearch } from '@/components/showcase/condition-guide-search';
import type { BeforeAfterCaseDTO, ConditionProcedureDTO } from '@/modules/clinical-cms';

const SAMPLE_CASE: BeforeAfterCaseDTO = {
  id: 'case-1',
  slug: 'demo-case-acne-scars',
  specialtySlug: 'lazer-dermatologiyasi',
  specialtyTitle: 'Lazer dermatologiyası',
  title: 'Postakne atrofik çapıqlarının fraksional CO2 lazer korreksiyası',
  clinicalContext: '3 seans fraksional CO2 lazer protokolu.',
  sessionsCount: 3,
  beforeImageUrl: '/media/pilot/case-acne-before.jpg',
  afterImageUrl: '/media/pilot/case-acne-after.jpg',
  patientConsentDocumented: true,
};

const SAMPLE_ITEMS: ConditionProcedureDTO[] = [
  {
    id: '1',
    slug: 'psoriaz-sedef',
    kind: 'condition',
    specialtySlug: 'dermatologiya',
    specialtyTitle: 'Dermatologiya',
    categoryKey: 'inflammatory',
    title: 'Psoriaz (Sədəf xəstəliyi)',
    summary: 'Xroniki iltihablı dəri xəstəliyi.',
    searchKeywords: ['sədəf', 'psoriaz'],
    isFeatured: true,
  },
  {
    id: '2',
    slug: 'fraksional-co2-lazer',
    kind: 'procedure',
    specialtySlug: 'lazer-dermatologiyasi',
    specialtyTitle: 'Lazer dermatologiyası',
    categoryKey: 'laser',
    title: 'Fraksional CO2 Lazer Yenilənməsi',
    summary: 'Akne çapıqlarının hamarlaşdırılması.',
    searchKeywords: ['co2', 'lazer', 'çapıq'],
    isFeatured: true,
  },
];

describe('Ethical Before/After Reveal Gate', () => {
  it('renders blurred by default and toggles revealed/hidden state on explicit visitor click', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <BeforeAfterCard
        item={SAMPLE_CASE}
        beforeVerifiedSrc={null}
        afterVerifiedSrc={null}
        labels={{
          sensitivityNotice: 'Klinik dəri görüntüsü · Pasiyent razılığı ilə',
          revealButton: 'Şəkli göstər',
          hideButton: 'Gizlət',
          beforeLabel: 'Əvvəl',
          afterLabel: 'Sonra',
          sessionsLabel: '3 seans',
        }}
      />
    );

    const visualRegion = container.querySelector('[data-testid="before-after-visual"]');
    expect(visualRegion?.getAttribute('data-revealed')).toBe('false');
    expect(screen.getByRole('button', { name: 'Şəkli göstər' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Şəkli göstər' }));
    expect(visualRegion?.getAttribute('data-revealed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Gizlət' })).toBeTruthy();

    const slider = screen.getByRole('slider');
    expect(slider.getAttribute('aria-valuenow')).toBe('50');
    slider.focus();
    await user.keyboard('{ArrowRight}');
    expect(slider.getAttribute('aria-valuenow')).toBe('55');
    await user.keyboard('{ArrowLeft}');
    expect(slider.getAttribute('aria-valuenow')).toBe('50');

    await user.click(screen.getByRole('button', { name: 'Gizlət' }));
    expect(visualRegion?.getAttribute('data-revealed')).toBe('false');
  });
});

describe('ConditionGuideSearch interactive filter', () => {
  it('filters clinical directory by Azerbaijani keyword and condition/procedure kind', async () => {
    const user = userEvent.setup();
    render(
      <NextIntlClientProvider locale="az" messages={{}}>
        <ConditionGuideSearch
          items={SAMPLE_ITEMS}
          labels={{
            searchPlaceholder: 'Axtar...',
            filterAll: 'Hamısı',
            filterCondition: 'Xəstəliklər',
            filterProcedure: 'Prosedurlar',
            noResults: 'Tapılmadı',
          }}
        />
      </NextIntlClientProvider>
    );

    expect(screen.getByText('Psoriaz (Sədəf xəstəliyi)')).toBeTruthy();
    expect(screen.getByText('Fraksional CO2 Lazer Yenilənməsi')).toBeTruthy();

    // Filter by procedure button
    await user.click(screen.getByRole('button', { name: 'Prosedurlar' }));
    expect(screen.queryByText('Psoriaz (Sədəf xəstəliyi)')).toBeNull();
    expect(screen.getByText('Fraksional CO2 Lazer Yenilənməsi')).toBeTruthy();

    // Reset to All and search by Azerbaijani synonym "sədəf"
    await user.click(screen.getByRole('button', { name: 'Hamısı' }));
    await user.type(screen.getByPlaceholderText('Axtar...'), 'sədəf');
    expect(screen.getByText('Psoriaz (Sədəf xəstəliyi)')).toBeTruthy();
    expect(screen.queryByText('Fraksional CO2 Lazer Yenilənməsi')).toBeNull();
  });
});
