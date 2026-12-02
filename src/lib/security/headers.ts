export interface SecurityHeader {
  key: string;
  value: string;
}

export interface CspOptions {
  nonce: string;
  isDev: boolean;
  isHttpsAppUrl: boolean;
}

export function buildCspHeader({ nonce, isDev, isHttpsAppUrl }: CspOptions): string {
  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    'https://challenges.cloudflare.com',
    ...(isDev ? ["'unsafe-eval'"] : []),
  ];

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://challenges.cloudflare.com",
    "frame-src 'self' https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isHttpsAppUrl ? ['upgrade-insecure-requests'] : []),
  ];

  return directives.join('; ');
}

export function buildApiCspHeader(): string {
  return "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
}

export function buildStaticSecurityHeaders({ isProd }: { isProd: boolean }): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=()',
    },
    { key: 'X-DNS-Prefetch-Control', value: 'off' },
  ];

  if (isProd) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains; preload',
    });
  }

  return headers;
}
