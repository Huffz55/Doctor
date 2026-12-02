import type { NextConfig } from 'next';
import { buildApiCspHeader, buildStaticSecurityHeaders } from './src/lib/security/headers';

const isProd = process.env.NODE_ENV === 'production';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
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
    ];
  },
};

export default nextConfig;
