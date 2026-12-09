import QRCode from 'qrcode';

/**
 * Generates a crisp local inline SVG QR code string with zero external network calls.
 * Uses the Swiss Clinical White palette (#0F3D5E on #FFFFFF).
 */
export async function generateLocalQrSvg(targetUrl: string): Promise<string> {
  const trimmed = targetUrl.trim();
  if (!trimmed) {
    throw new Error('QR ünvanı boş ola bilməz');
  }

  return QRCode.toString(trimmed, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 240,
    color: {
      dark: '#0F3D5E',
      light: '#FFFFFF',
    },
  });
}
