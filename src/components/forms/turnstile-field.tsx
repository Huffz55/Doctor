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

  useEffect(() => {
    if (devBypass) {
      onTokenRef.current('dev-bypass-token');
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
  }, [siteKey, locale, nonce, devBypass]);

  if (devBypass) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} className="min-h-[65px]" />
      {error && (
        <p role="alert" className="text-xs font-medium text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
