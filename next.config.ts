import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { buildApiCspHeader, buildStaticSecurityHeaders } from './src/lib/security/headers';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const isProd = process.env.NODE_ENV === 'production';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  async headers() {
    const baseHeaders = buildStaticSecurityHeaders({ isProd });
    return [
      {
        source: '/(.*)',
        headers: baseHeaders,
      },
      {
        source: '/api/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Content-Security-Policy', value: buildApiCspHeader() },
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
        ],
      },
      {
        source: '/api/media/cases/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Content-Security-Policy', value: buildApiCspHeader() },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/images/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/media/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/api/media/gallery/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Content-Security-Policy', value: buildApiCspHeader() },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/api/clinician/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Content-Security-Policy', value: buildApiCspHeader() },
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/api/clinician/attachments/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Content-Security-Policy', value: 'sandbox' },
          { key: 'Cache-Control', value: 'no-store, private' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/clinician',
        headers: [
          ...baseHeaders,
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/clinician/(.*)',
        headers: [
          ...baseHeaders,
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
