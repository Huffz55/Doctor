'use client';

import { useEffect, useRef } from 'react';
import type { Locale } from '@/lib/db/types';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          language?: string;
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      remove: (widgetId: string) => void;
    };
  }
}

interface TurnstileFieldProps {
  siteKey: string;
  locale: Locale;
  nonce?: string;
  devBypass?: boolean;
  onToken: (token: string) => void;
  error?: string;
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const CLOUDFLARE_ALWAYS_PASS_TEST_SITE_KEY = '1x00000000000000000000AA';

export function isTurnstileTestOrBypass(siteKey: string, devBypass: boolean): boolean {
  return devBypass || siteKey.trim() === CLOUDFLARE_ALWAYS_PASS_TEST_SITE_KEY;
}

export function TurnstileField({
  siteKey,
  locale,
  nonce,
  devBypass = false,
  onToken,
  error,
}: TurnstileFieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onTokenRef = useRef(onToken);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  const hideWidget = isTurnstileTestOrBypass(siteKey, devBypass);
  const bypassToken = devBypass ? 'dev-bypass-token' : 'XXXX.DUMMY.TOKEN.XXXX';

  useEffect(() => {
    if (hideWidget) {
      onTokenRef.current(bypassToken);
      return;
    }

    if (!siteKey || !containerRef.current) return;

    let widgetId: string | null = null;
    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      containerRef.current.innerHTML = '';
      widgetId = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'light',
        language: locale,
        callback: (token) => onTokenRef.current(token),
        'expired-callback': () => onTokenRef.current(''),
        'error-callback': () => onTokenRef.current(''),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
      if (!script) {
        script = document.createElement('script');
        script.src = SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        if (nonce) {
          script.nonce = nonce;
        }
        document.head.appendChild(script);
      }
      script.addEventListener('load', mountWidget);

      return () => {
        cancelled = true;
        script?.removeEventListener('load', mountWidget);
        if (widgetId && window.turnstile) {
          window.turnstile.remove(widgetId);
        }
      };
    }

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [siteKey, locale, nonce, bypassToken, hideWidget]);

  if (hideWidget) {
    return <input type="hidden" name="cf-turnstile-response" value={bypassToken} />;
  }

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} className="h-[65px]" />
      {error && (
        <p role="alert" className="text-xs font-medium text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
