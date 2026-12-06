import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Həkim Paneli — Dr. Pərviz Dadaşov',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ClinicianLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-surface-subtle text-ink">{children}</div>;
}
