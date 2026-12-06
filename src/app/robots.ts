import type { MetadataRoute } from 'next';
import { getSiteConfig } from '@/modules/site-config';

export default function robots(): MetadataRoute.Robots {
  const config = getSiteConfig();
  const baseUrl = (process.env.APP_URL ?? `https://${config.domain}`).replace(/\/$/, '');

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/clinician', '/clinician/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
