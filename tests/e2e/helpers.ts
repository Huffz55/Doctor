import type { Page } from '@playwright/test';

export interface PageTelemetry {
  consoleErrors: string[];
  pageErrors: string[];
  cspViolations: string[];
  failedResponses: string[];
}

export async function attachStrictTelemetry(
  page: Page,
  options: { allow404?: boolean } = {}
): Promise<PageTelemetry> {
  const telemetry: PageTelemetry = {
    consoleErrors: [],
    pageErrors: [],
    cspViolations: [],
    failedResponses: [],
  };

  await page.addInitScript(() => {
    const win = window as unknown as { __cspViolations?: string[] };
    win.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      win.__cspViolations?.push(
        `${event.violatedDirective} | ${event.blockedURI || 'inline'} | ${event.disposition} | ${event.sourceFile}:${event.lineNumber}:${event.columnNumber} | ${event.sample}`
      );
    });
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (options.allow404 && text.includes('status of 404')) {
        return;
      }
      telemetry.consoleErrors.push(text);
    }
  });

  page.on('pageerror', (err) => {
    telemetry.pageErrors.push(err.message);
  });

  page.on('response', (res) => {
    const status = res.status();
    if (status >= 400) {
      if (options.allow404 && status === 404) {
        return;
      }
      telemetry.failedResponses.push(`${status} ${res.url()}`);
    }
  });

  return telemetry;
}

export async function collectCspViolations(page: Page, telemetry: PageTelemetry): Promise<void> {
  const recorded = await page.evaluate(() => {
    const win = window as unknown as { __cspViolations?: string[] };
    return win.__cspViolations ?? [];
  });
  telemetry.cspViolations.push(...recorded);
}

export const FORBIDDEN_LEGACY_TYPOS = [
  'ƏTARFLI',
  'dermatalogiyası',
  'Kosmetalogiya',
  'Tıbbi',
  'Görseli',
];
