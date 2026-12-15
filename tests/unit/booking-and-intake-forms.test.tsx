// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import azMessages from '../../messages/az.json';
import { QuickBookingFlow } from '@/components/forms/quick-booking-form';
import { MultiStepIntakeForm } from '@/components/forms/multi-step-intake-form';
import { getIntakeSchema } from '@/modules/intake/schema-loader';
import type { SchedulingOptionsDTO } from '@/modules/scheduling';

if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const MOCK_OPTIONS: SchedulingOptionsDTO = {
  enabledConsultationTypes: ['in_clinic', 'regional'],
  primaryLocation: {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'baku-melhem',
    kind: 'primary_clinic',
    name: 'Məlhəm Beynəlxalq Hospital',
    city: 'Bakı',
    addressLine: 'C. Naxçıvanski küçəsi 433',
    district: 'Nizami rayonu',
    postalCode: 'AZ1118',
    phone: '+994 77 712 22 71',
    whatsappPhone: '994777122271',
    mapEmbedUrl: null,
    mapDirectionsUrl: null,
    recurringWeekdays: [1, 2, 3, 4, 5],
    hoursLabel: '09:00–16:00',
  },
  regionalLocations: [
    {
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'lenkeran',
      kind: 'regional_clinic',
      name: 'Lənkəran Regional Qəbul',
      city: 'Lənkəran',
      addressLine: 'Lənkəran şəhəri',
      district: null,
      postalCode: null,
      phone: '+994 77 712 22 71',
      whatsappPhone: '994777122271',
      mapEmbedUrl: null,
      mapDirectionsUrl: null,
      recurringWeekdays: [6],
      hoursLabel: '09:00–16:00',
    },
  ],
  onlineLocation: null,
  upcomingRegionalVisits: [
    {
      id: '33333333-3333-4333-8333-333333333333',
      locationId: '22222222-2222-4222-8222-222222222222',
      locationSlug: 'lenkeran',
      city: 'Lənkəran',
      locationName: 'Lənkəran Regional Qəbul',
      visitDate: '2026-12-05',
      startTime: '09:00',
      endTime: '16:00',
      notes: null,
    },
  ],
};

describe('QuickBookingFlow (20-second booking + optional Step 2 intake)', () => {
  it('submits Step 1 booking without mandatory medical questions and displays reference code + optional intake opt-out', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              referenceCode: 'PRV-482910',
              intakeLinkToken: 'secure-single-use-token-1234567890',
              intakeLinkExpiresAt: '2026-12-02T17:00:00Z',
              summary: {
                consultationType: 'in_clinic',
                locationName: 'Məlhəm Beynəlxalq Hospital',
                city: 'Bakı',
                preferredDate: '2026-12-07',
                preferredTimeWindow: 'morning',
                specialtySlug: null,
              },
            },
          }),
          { status: 201 }
        )
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <NextIntlClientProvider locale="az" messages={azMessages}>
        <QuickBookingFlow
          locale="az"
          options={MOCK_OPTIONS}
          specialties={[
            {
              id: '44444444-4444-4444-8444-444444444444',
              slug: 'dermatologiya',
              title: 'Dermatologiya',
              shortSummary: 'Summary',
              heroImageUrl: null,
              iconKey: 'stethoscope',
              intakeSchemaSlug: 'dermatology-v1',
            },
          ]}
          intakeSchema={getIntakeSchema('dermatologiya')}
          consentVersion="2026-12-v1"
          turnstileSiteKey=""
          devBypassTurnstile
        />
      </NextIntlClientProvider>
    );

    // Step 1 must NOT require consent checkbox or medical history
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByTestId('booking-filter-bar')).toBeTruthy();
    expect(screen.getByTestId('booking-ai-toggle')).toBeTruthy();

    await user.type(screen.getByLabelText(azMessages.booking.patientName), 'Aysel Məmmədova');
    await user.type(screen.getByLabelText(azMessages.booking.patientPhone), '077 712 22 71');
    await user.click(screen.getByRole('button', { name: azMessages.booking.submit }));

    await waitFor(() => {
      expect(screen.getByText('PRV-482910')).toBeTruthy();
    });

    // Confirmation offers clickable Anamnez anketi, Google Calendar 1-click button, and optional intake CTA
    const anamnezLink = screen.getByTestId('confirmation-anamnez-link');
    expect(anamnezLink.getAttribute('href')).toContain('/intake?ref=PRV-482910');

    const gcalLink = screen.getByTestId('add-to-google-calendar-link');
    expect(gcalLink.getAttribute('href')).toContain('https://calendar.google.com/calendar/render');
    expect(gcalLink.getAttribute('href')).toContain('PRV-482910');

    expect(
      screen.getByRole('button', { name: azMessages.booking.startOptionalIntake })
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: azMessages.booking.skipOptionalIntake })).toBeTruthy();
  });

  it('uses Saat aralığı dropdown and sends not_specified defaults (never fabricated 30_44/1_4_weeks) for inline AI drawer, without encryption banner', async () => {
    const user = userEvent.setup();
    const intakeBodies: unknown[] = [];
    const appointmentBodies: unknown[] = [];

    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/appointments')) {
        appointmentBodies.push(JSON.parse(String(init?.body ?? '{}')));
        return new Response(
          JSON.stringify({
            ok: true,
            data: {
              referenceCode: 'PRV-519204',
              intakeLinkToken: 'secure-single-use-token-9876543210',
              intakeLinkExpiresAt: '2026-12-02T17:00:00Z',
              summary: {
                consultationType: 'in_clinic',
                locationName: 'Məlhəm Beynəlxalq Hospital',
                city: 'Bakı',
                preferredDate: '2026-12-07',
                preferredTimeWindow: 'afternoon',
                specialtySlug: 'dermatologiya',
              },
            },
          }),
          { status: 201 }
        );
      }
      if (url.includes('/api/intake')) {
        intakeBodies.push(JSON.parse(String(init?.body ?? '{}')));
        return new Response(
          JSON.stringify({
            ok: true,
            data: { intakeId: '66666666-6666-4666-8666-666666666666', status: 'received' },
          }),
          { status: 201 }
        );
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <NextIntlClientProvider locale="az" messages={azMessages}>
        <QuickBookingFlow
          locale="az"
          options={MOCK_OPTIONS}
          specialties={[
            {
              id: '44444444-4444-4444-8444-444444444444',
              slug: 'dermatologiya',
              title: 'Dermatologiya',
              shortSummary: 'Summary',
              heroImageUrl: null,
              iconKey: 'stethoscope',
              intakeSchemaSlug: 'dermatology-v1',
            },
          ]}
          intakeSchema={getIntakeSchema('dermatologiya')}
          consentVersion="2026-12-v1"
          turnstileSiteKey=""
          devBypassTurnstile
        />
      </NextIntlClientProvider>
    );

    // Unified 3-column filter row includes Saat aralığı dropdown
    const timeSelect = screen.getByTestId('booking-time-filter') as HTMLSelectElement;
    await user.selectOptions(timeSelect, 'afternoon');
    expect(timeSelect.value).toBe('afternoon');

    await user.type(screen.getByLabelText(azMessages.booking.patientName), 'Ləman Quliyeva');
    await user.type(screen.getByLabelText(azMessages.booking.patientPhone), '050 611 22 33');

    // Open inline AI drawer, enter only a brief note (no age/duration/progression)
    await user.click(screen.getByTestId('booking-ai-toggle'));
    await user.type(
      screen.getByLabelText(azMessages.booking.aiNoteLabel),
      'Alın nahiyəsində sızanaqlar yaranıb'
    );
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: azMessages.booking.submit }));

    await waitFor(() => {
      expect(screen.getByText('PRV-519204')).toBeTruthy();
    });

    expect(appointmentBodies).toHaveLength(1);
    expect((appointmentBodies[0] as { preferredTimeWindow: string }).preferredTimeWindow).toBe(
      'afternoon'
    );

    expect(intakeBodies).toHaveLength(1);
    const sentAnswers = (intakeBodies[0] as { answers: Record<string, unknown> }).answers;
    expect(sentAnswers.ageBand).toBe('not_specified');
    expect(sentAnswers.symptomDuration).toBe('not_specified');
    expect(sentAnswers.symptomProgression).toBe('not_specified');
    expect(sentAnswers.symptomSeverity).toBeNull();
    expect(JSON.stringify(sentAnswers)).not.toContain('30_44');
    expect(JSON.stringify(sentAnswers)).not.toContain('1_4_weeks');

    // Green technical encryption/AI confirmation box must NOT appear after booking
    expect(screen.queryByTestId('booking-ai-attached-banner')).toBeNull();
    expect(document.body.textContent).not.toContain('şifrələnərək həkimə göndərildi');
  });
});

describe('MultiStepIntakeForm (versioned consent & zero AI output exposure)', () => {
  it('blocks final submission until explicit versioned consent is checked and displays clean receipt with zero AI output', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            ok: true,
            data: { intakeId: '55555555-5555-4555-8555-555555555555', status: 'received' },
          }),
          { status: 201 }
        )
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <NextIntlClientProvider locale="az" messages={azMessages}>
        <MultiStepIntakeForm
          locale="az"
          source="standalone"
          specialtySlug="dermatologiya"
          schema={getIntakeSchema('dermatologiya')}
          consentVersion="2026-12-v1"
          turnstileSiteKey=""
          devBypassTurnstile
        />
      </NextIntlClientProvider>
    );

    // Fill minimal standalone identity fields + Step 1 selections
    await user.type(screen.getByLabelText(azMessages.booking.patientName), 'Rəşad Nəsirov');
    await user.type(screen.getByLabelText(azMessages.booking.patientPhone), '055 321 98 76');
    await user.click(screen.getByRole('button', { name: 'Üz' }));
    await user.click(screen.getByRole('button', { name: azMessages.intake.nextStep }));

    // Step 2 -> Step 3
    await user.click(screen.getByRole('button', { name: azMessages.intake.nextStep }));

    // Step 3: Submit button disabled or blocked until explicit consent checked
    const submitBtn = screen.getByRole('button', { name: azMessages.intake.submit });
    await user.click(submitBtn);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('checkbox'));
    await user.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(azMessages.intake.successTitle)).toBeTruthy();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toContain('differential');
    expect(document.body.textContent).not.toContain('clinicalSummary');
  });
});
