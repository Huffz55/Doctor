export interface WhatsAppCloudConfig {
  accessToken: string;
  phoneNumberId: string;
  apiVersion: string;
}

export interface WhatsAppTemplateMessagePayload {
  toPhoneDigits: string;
  templateName: string;
  languageCode: 'az' | 'ru' | 'en';
  bodyParameters?: string[];
}

export interface WhatsAppDispatchResult {
  ok: boolean;
  skipped: boolean;
  reason?: string;
  messageId?: string;
  error?: string;
}

export interface WhatsAppAdapterDeps {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}

/**
 * Resolves optional WhatsApp Cloud API credentials from environment.
 * Disabled by default unless WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_CLOUD_PHONE_NUMBER_ID are configured.
 */
export function resolveWhatsAppCloudConfig(
  env: Record<string, string | undefined> = process.env
): WhatsAppCloudConfig | null {
  const accessToken = (env.WHATSAPP_CLOUD_ACCESS_TOKEN ?? '').trim();
  const phoneNumberId = (env.WHATSAPP_CLOUD_PHONE_NUMBER_ID ?? '').trim();
  const apiVersion = (env.WHATSAPP_CLOUD_API_VERSION ?? 'v21.0').trim() || 'v21.0';
  if (!accessToken || !phoneNumberId) {
    return null;
  }
  return { accessToken, phoneNumberId, apiVersion };
}

export function isWhatsAppCloudConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return resolveWhatsAppCloudConfig(env) !== null;
}

/**
 * Clean, typed optional WhatsApp Cloud API adapter hook.
 * No-ops cleanly when unconfigured so automated WhatsApp delivery can be activated via env vars later.
 */
export class WhatsAppCloudAdapter {
  private readonly env: Record<string, string | undefined>;
  private readonly fetchFn: typeof fetch;

  constructor(deps: WhatsAppAdapterDeps = {}) {
    this.env = deps.env ?? process.env;
    this.fetchFn = deps.fetchFn ?? fetch;
  }

  isEnabled(): boolean {
    return isWhatsAppCloudConfigured(this.env);
  }

  async sendTemplateMessage(
    payload: WhatsAppTemplateMessagePayload
  ): Promise<WhatsAppDispatchResult> {
    const config = resolveWhatsAppCloudConfig(this.env);
    if (!config) {
      return { ok: true, skipped: true, reason: 'not_configured' };
    }

    const sanitizedDigits = payload.toPhoneDigits.replace(/\D/g, '');
    if (sanitizedDigits.length < 9) {
      return { ok: false, skipped: false, error: 'Invalid WhatsApp recipient phone number' };
    }

    const endpoint = `https://graph.facebook.com/${encodeURIComponent(config.apiVersion)}/${encodeURIComponent(config.phoneNumberId)}/messages`;

    try {
      const res = await this.fetchFn(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: sanitizedDigits,
          type: 'template',
          template: {
            name: payload.templateName,
            language: { code: payload.languageCode },
            ...(payload.bodyParameters && payload.bodyParameters.length > 0
              ? {
                  components: [
                    {
                      type: 'body',
                      parameters: payload.bodyParameters.map((text) => ({
                        type: 'text',
                        text,
                      })),
                    },
                  ],
                }
              : {}),
          },
        }),
      });

      if (!res.ok) {
        return {
          ok: false,
          skipped: false,
          error: `WhatsApp Cloud API returned ${res.status}`,
        };
      }

      const json = (await res.json()) as { messages?: Array<{ id?: string }> };
      return {
        ok: true,
        skipped: false,
        messageId: json.messages?.[0]?.id,
      };
    } catch (error) {
      return {
        ok: false,
        skipped: false,
        error: error instanceof Error ? error.message : 'WhatsApp Cloud dispatch error',
      };
    }
  }
}

let defaultWhatsAppAdapter: WhatsAppCloudAdapter | null = null;

export function getWhatsAppCloudAdapter(): WhatsAppCloudAdapter {
  if (!defaultWhatsAppAdapter) {
    defaultWhatsAppAdapter = new WhatsAppCloudAdapter();
  }
  return defaultWhatsAppAdapter;
}
