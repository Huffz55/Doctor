import { z } from 'zod';
import { getServerEnv } from '@/lib/env';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_TIMEOUT_MS = 5000;

const TurnstileResponseSchema = z.object({
  success: z.boolean(),
  'error-codes': z.array(z.string()).optional(),
});

export interface TurnstileVerifyOptions {
  secretKey?: string;
  remoteIp?: string;
  nodeEnv?: 'development' | 'test' | 'production';
  bypassInDev?: boolean;
  fetcher?: typeof fetch;
}

export interface TurnstileVerifyResult {
  ok: boolean;
  errorCodes?: string[];
}

export async function verifyTurnstileToken(
  token: string,
  options: TurnstileVerifyOptions = {}
): Promise<TurnstileVerifyResult> {
  const nodeEnv =
    options.nodeEnv ?? (process.env.NODE_ENV as 'development' | 'test' | 'production');
  const bypassInDev = options.bypassInDev ?? getServerEnv().TURNSTILE_BYPASS_DEV;

  // Bypass is strictly impossible in production
  if (nodeEnv !== 'production' && bypassInDev) {
    return { ok: true };
  }

  const trimmedToken = token.trim();
  if (!trimmedToken) {
    return { ok: false, errorCodes: ['missing-input-response'] };
  }

  const secretKey = options.secretKey ?? getServerEnv().TURNSTILE_SECRET_KEY;
  if (!secretKey) {
    return { ok: false, errorCodes: ['missing-input-secret'] };
  }

  const body = new URLSearchParams({
    secret: secretKey,
    response: trimmedToken,
  });
  if (options.remoteIp) {
    body.set('remoteip', options.remoteIp);
  }

  const fetcher = options.fetcher ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TURNSTILE_TIMEOUT_MS);

  try {
    const response = await fetcher(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, errorCodes: [`http-${response.status}`] };
    }

    const parsed = TurnstileResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      return { ok: false, errorCodes: ['invalid-response'] };
    }

    return {
      ok: parsed.data.success,
      errorCodes: parsed.data['error-codes'],
    };
  } catch {
    return { ok: false, errorCodes: ['network-error'] };
  } finally {
    clearTimeout(timeout);
  }
}
