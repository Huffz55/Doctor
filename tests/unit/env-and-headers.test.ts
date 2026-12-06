import { describe, expect, it } from 'vitest';
import { parseServerEnv } from '@/lib/env';
import { buildCspHeader, buildStaticSecurityHeaders } from '@/lib/security/headers';

const VALID_BASE_ENV = {
  NODE_ENV: 'production',
  APP_URL: 'https://dermatoloqparviz.az',
  DATABASE_URL: 'postgresql://clinic_app:secret@localhost:5433/clinic_parviz',
  CLINIC_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  CLINIC_ENCRYPTION_KEY_ID: 'k1',
  CLINIC_ENCRYPTION_PREVIOUS_KEYS: '{}',
  CLINIC_HMAC_SECRET: 'a'.repeat(32),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
  TURNSTILE_BYPASS_DEV: 'false',
  AI_PROVIDER: 'gemini',
  GEMINI_API_KEY: '',
  GEMINI_MODEL: 'gemini-2.5-flash',
  GROQ_API_KEY: '',
  GROQ_MODEL: 'llama-3.3-70b-versatile',
  OLLAMA_BASE_URL: 'http://localhost:11434',
  OLLAMA_MODEL: 'medgemma:4b',
  CLINICIAN_ADMIN_PASSWORD: 'ProdStrongPassword2026!',
};

describe('parseServerEnv', () => {
  it('parses a valid production environment configuration', () => {
    const env = parseServerEnv(VALID_BASE_ENV);
    expect(env.APP_URL).toBe('https://dermatoloqparviz.az');
    expect(env.CLINIC_ENCRYPTION_KEY_ID).toBe('k1');
    expect(env.AI_PROVIDER).toBe('gemini');
    expect(env.TURNSTILE_BYPASS_DEV).toBe(false);
  });

  it('rejects CLINIC_ENCRYPTION_KEY when decoded length is not exactly 32 bytes', () => {
    expect(() =>
      parseServerEnv({
        ...VALID_BASE_ENV,
        CLINIC_ENCRYPTION_KEY: Buffer.alloc(16, 1).toString('base64'),
      })
    ).toThrow(/CLINIC_ENCRYPTION_KEY/);
  });

  it('rejects CLINIC_HMAC_SECRET shorter than 32 characters', () => {
    expect(() =>
      parseServerEnv({
        ...VALID_BASE_ENV,
        CLINIC_HMAC_SECRET: 'too-short',
      })
    ).toThrow(/CLINIC_HMAC_SECRET/);
  });

  it('rejects TURNSTILE_BYPASS_DEV=true in production', () => {
    expect(() =>
      parseServerEnv({
        ...VALID_BASE_ENV,
        NODE_ENV: 'production',
        TURNSTILE_BYPASS_DEV: 'true',
      })
    ).toThrow(/TURNSTILE_BYPASS_DEV/);
  });

  it('validates CLINIC_ENCRYPTION_PREVIOUS_KEYS entries are 32-byte base64 keys', () => {
    const env = parseServerEnv({
      ...VALID_BASE_ENV,
      CLINIC_ENCRYPTION_PREVIOUS_KEYS: JSON.stringify({
        k0: Buffer.alloc(32, 3).toString('base64'),
      }),
    });
    expect(Object.keys(env.CLINIC_ENCRYPTION_PREVIOUS_KEYS)).toEqual(['k0']);

    expect(() =>
      parseServerEnv({
        ...VALID_BASE_ENV,
        CLINIC_ENCRYPTION_PREVIOUS_KEYS: JSON.stringify({ k0: 'not-32-bytes' }),
      })
    ).toThrow(/CLINIC_ENCRYPTION_PREVIOUS_KEYS/);
  });

  it('requires strong CLINICIAN_ADMIN_PASSWORD in production and defaults safely in dev', () => {
    expect(() =>
      parseServerEnv({
        ...VALID_BASE_ENV,
        NODE_ENV: 'production',
        CLINICIAN_ADMIN_PASSWORD: '',
      })
    ).toThrow(/CLINICIAN_ADMIN_PASSWORD/);

    expect(() =>
      parseServerEnv({
        ...VALID_BASE_ENV,
        NODE_ENV: 'production',
        CLINICIAN_ADMIN_PASSWORD: 'short',
      })
    ).toThrow(/CLINICIAN_ADMIN_PASSWORD/);

    const devEnv = parseServerEnv({
      ...VALID_BASE_ENV,
      NODE_ENV: 'development',
      CLINICIAN_ADMIN_PASSWORD: '',
    });
    expect(devEnv.CLINICIAN_ADMIN_PASSWORD).toBe('ClinicDemo2026!');
  });
});

describe('Security Headers & Production CSP', () => {
  it('builds strict production CSP with per-request nonce, Cloudflare Turnstile, and no unsafe-eval', () => {
    const csp = buildCspHeader({
      nonce: 'abc123nonce==',
      isDev: false,
      isHttpsAppUrl: true,
    });

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain(
      "script-src 'self' 'nonce-abc123nonce==' https://challenges.cloudflare.com"
    );
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain(
      "frame-src 'self' https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.google.com"
    );
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('omits upgrade-insecure-requests on local http:// production verification builds so next start hydrates cleanly', () => {
    const csp = buildCspHeader({
      nonce: 'localNonce',
      isDev: false,
      isHttpsAppUrl: false,
    });

    expect(csp).not.toContain('upgrade-insecure-requests');
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("'nonce-localNonce'");
  });

  it('allows unsafe-eval only in development mode', () => {
    const devCsp = buildCspHeader({
      nonce: 'devNonce',
      isDev: true,
      isHttpsAppUrl: false,
    });
    expect(devCsp).toContain("'unsafe-eval'");
  });

  it('emits HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, and Permissions-Policy', () => {
    const headers = buildStaticSecurityHeaders({ isProd: true });
    const map = new Map(headers.map((h) => [h.key, h.value]));

    expect(map.get('Strict-Transport-Security')).toContain('max-age=63072000');
    expect(map.get('X-Content-Type-Options')).toBe('nosniff');
    expect(map.get('X-Frame-Options')).toBe('DENY');
    expect(map.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(map.get('Permissions-Policy')).toContain('camera=()');
  });
});
