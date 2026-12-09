import type { SiteConfig } from '@/modules/site-config';

function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function resolveTelNumber(config: SiteConfig): string {
  const fromHref = config.primaryClinic.phoneHref.replace(/^tel:/i, '').trim();
  if (fromHref.startsWith('+')) return fromHref;
  const digits = config.primaryClinic.whatsappDigits.replace(/\D/g, '');
  return digits ? `+${digits}` : config.primaryClinic.phoneDisplay;
}

/**
 * Generates an RFC 6350 vCard 4.0 contact file from the resolved clinic configuration.
 */
export function buildClinicVCard(config: SiteConfig, siteOrigin?: string): string {
  const fullName = config.doctor.fullName.az;
  const title = config.doctor.title.az;
  const org = config.primaryClinic.name.az;
  const street = config.primaryClinic.addressLine.az;
  const district = config.primaryClinic.district.az;
  const city = config.primaryClinic.city.az;
  const postalCode = config.primaryClinic.postalCode;
  const tel = resolveTelNumber(config);
  const email = config.primaryClinic.email;
  const url = siteOrigin ? siteOrigin.replace(/\/+$/, '') : `https://${config.domain}`;

  const lines = [
    'BEGIN:VCARD',
    'VERSION:4.0',
    `FN:${escapeVCardValue(fullName)}`,
    'N:Dadaşov;Pərviz;;Dr.;',
    `TITLE:${escapeVCardValue(title)}`,
    `ORG:${escapeVCardValue(org)}`,
    `TEL;TYPE=work,voice;VALUE=uri:tel:${tel}`,
    `EMAIL;TYPE=work:${escapeVCardValue(email)}`,
    `ADR;TYPE=work:;;${escapeVCardValue(street)};${escapeVCardValue(city)};${escapeVCardValue(district)};${escapeVCardValue(postalCode)};Azərbaycan`,
    `URL:${url}`,
    `NOTE:${escapeVCardValue(`Bakı qəbul saatları: ${config.primaryClinic.weekdayHours}`)}`,
    'END:VCARD',
  ];

  return `${lines.join('\r\n')}\r\n`;
}
