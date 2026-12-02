import type { ReactNode } from 'react';
import { IBM_Plex_Mono, IBM_Plex_Sans, Source_Serif_4 } from 'next/font/google';
import { getLocale } from 'next-intl/server';
import { isSupportedLocale } from '@/lib/i18n/localize';
import './globals.css';

const sourceSerif4 = Source_Serif_4({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-source-serif-4',
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-ibm-plex-sans',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  weight: ['400', '500'],
  display: 'swap',
  variable: '--font-ibm-plex-mono',
});

const fontVariableClasses = `${sourceSerif4.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  let lang = 'az';
  try {
    const resolved = await getLocale();
    if (isSupportedLocale(resolved)) {
      lang = resolved;
    }
  } catch {
    lang = 'az';
  }

  return (
    <html lang={lang} className={fontVariableClasses} data-type="service">
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
