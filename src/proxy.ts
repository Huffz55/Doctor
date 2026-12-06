import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from '@/i18n/routing';
import { buildCspHeader } from '@/lib/security/headers';

const handleI18nRouting = createMiddleware(routing);

function generateRequestNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString('base64');
}

export default function proxy(request: NextRequest) {
  const nonce = generateRequestNonce();
  const isDev = process.env.NODE_ENV === 'development';
  const appUrl = process.env.APP_URL ?? '';
  const isHttpsAppUrl = !isDev && appUrl.startsWith('https://');

  const cspHeader = buildCspHeader({
    nonce,
    isDev,
    isHttpsAppUrl,
  });

  // Attach CSP + nonce onto incoming request headers so Next.js 16 SSR extracts
  // the nonce automatically and attaches it to hydration scripts.
  request.headers.set('x-nonce', nonce);
  request.headers.set('content-security-policy', cspHeader);

  const pathname = request.nextUrl.pathname;
  if (pathname === '/clinician' || pathname.startsWith('/clinician/')) {
    const requestHeaders = new Headers(request.headers);
    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    response.headers.set('Content-Security-Policy', cspHeader);
    response.headers.set('x-nonce', nonce);
    response.headers.set('Cache-Control', 'no-store, max-age=0');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }

  const response = handleI18nRouting(request);

  // Propagate override headers cleanly through next-intl rewrite/next responses
  const existingOverrides = response.headers.get('x-middleware-override-headers');
  const overrideSet = new Set(
    existingOverrides
      ? existingOverrides
          .split(',')
          .map((h) => h.trim())
          .filter(Boolean)
      : []
  );
  overrideSet.add('x-nonce');
  overrideSet.add('content-security-policy');
  response.headers.set('x-middleware-override-headers', Array.from(overrideSet).join(','));
  response.headers.set('x-middleware-request-x-nonce', nonce);
  response.headers.set('x-middleware-request-content-security-policy', cspHeader);

  // Emit CSP and x-nonce on the HTTP response sent to the browser
  response.headers.set('Content-Security-Policy', cspHeader);
  response.headers.set('x-nonce', nonce);

  return response;
}

export const config = {
  matcher: ['/((?!api|trpc|_next|_vercel|.*\\..*).*)'],
};
