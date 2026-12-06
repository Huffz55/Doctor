import { ImageResponse } from 'next/og';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getSiteConfig } from '@/modules/site-config';

const OG_PALETTE = {
  canvas: '#FFFFFF',
  stone: '#F3F1EC',
  hairline: '#E2E8F0',
  ink: '#111827',
  inkSecondary: '#4B5563',
  petrol: '#0F3D5E',
  petrolLight: '#EDF3F7',
  onPetrolMuted: '#D7E5EE',
} as const;

export function buildClinicalOgImage(locale: Locale): ImageResponse {
  const config = getSiteConfig();
  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: OG_PALETTE.canvas,
        padding: '56px 64px',
        borderTop: `10px solid ${OG_PALETTE.petrol}`,
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '8px 16px',
            backgroundColor: OG_PALETTE.petrolLight,
            border: `1px solid ${OG_PALETTE.hairline}`,
            borderRadius: '6px',
            color: OG_PALETTE.petrol,
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: '0.06em',
          }}
        >
          {`${clinicName} · ${city}`.toUpperCase()}
        </div>
        <div
          style={{
            color: OG_PALETTE.inkSecondary,
            fontSize: 20,
            fontWeight: 500,
          }}
        >
          {config.domain}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div
          style={{
            fontSize: 64,
            fontWeight: 600,
            color: OG_PALETTE.ink,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
          }}
        >
          {doctorName}
        </div>
        <div
          style={{
            fontSize: 30,
            fontWeight: 500,
            color: OG_PALETTE.petrol,
            lineHeight: 1.3,
          }}
        >
          {doctorTitle}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: OG_PALETTE.stone,
          border: `1px solid ${OG_PALETTE.hairline}`,
          borderRadius: '8px',
          padding: '22px 28px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <div style={{ fontSize: 18, color: OG_PALETTE.inkSecondary }}>
            {resolveLocalized(config.primaryClinic.addressLine, locale)}, {city}
          </div>
          <div style={{ fontSize: 22, fontWeight: 600, color: OG_PALETTE.ink }}>
            {config.primaryClinic.phoneDisplay} · {config.primaryClinic.weekdayHours}
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: OG_PALETTE.petrol,
            color: OG_PALETTE.canvas,
            borderRadius: '6px',
            padding: '12px 24px',
            fontSize: 20,
            fontWeight: 600,
          }}
        >
          {locale === 'ru'
            ? 'Запись на приём'
            : locale === 'en'
              ? 'Book Consultation'
              : 'Qəbula yazıl'}
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
    }
  );
}
