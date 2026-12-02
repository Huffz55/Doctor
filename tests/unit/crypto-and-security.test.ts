import { describe, expect, it, vi } from 'vitest';
import {
  createKeyRing,
  decryptField,
  encryptField,
  type EncryptionKeyRing,
} from '@/lib/crypto/aes-gcm';
import {
  computeIpHmac,
  computePhoneHmac,
  hashTokenSha256,
  normalizeAzPhone,
} from '@/lib/crypto/blind-index';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { verifyRequestOrigin } from '@/lib/security/origin-check';

const KEY_K1 = Buffer.alloc(32, 0x11).toString('base64');
const KEY_K0 = Buffer.alloc(32, 0x22).toString('base64');

const TEST_RING: EncryptionKeyRing = createKeyRing({
  activeKeyId: 'k1',
  activeKeyBase64: KEY_K1,
  previousKeysBase64: { k0: KEY_K0 },
});

describe('AES-256-GCM field encryption', () => {
  it('encrypts and decrypts Azerbaijani and Cyrillic UTF-8 strings with unique IVs', () => {
    const plaintext = 'Pərviz Dadaşov — Дерматология (sədəf, ekzema)';
    const aad = 'appointment_requests:11111111-1111-1111-1111-111111111111:patient_name_enc';

    const env1 = encryptField(plaintext, aad, TEST_RING);
    const env2 = encryptField(plaintext, aad, TEST_RING);

    expect(env1).toMatch(/^v1:k1:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/);
    expect(env1).not.toBe(env2);
    expect(env1).not.toContain('Pərviz');
    expect(decryptField(env1, aad, TEST_RING)).toBe(plaintext);
    expect(decryptField(env2, aad, TEST_RING)).toBe(plaintext);
  });

  it('rejects decryption when AAD does not match (prevents row/column ciphertext swapping)', () => {
    const aadA = 'intake_submissions:aaa:answers_enc';
    const aadB = 'intake_submissions:bbb:answers_enc';
    const envelope = encryptField('{"symptom":"eczema"}', aadA, TEST_RING);

    expect(() => decryptField(envelope, aadB, TEST_RING)).toThrow();
  });

  it('rejects decryption when ciphertext or authentication tag is tampered', () => {
    const aad = 'ai_assessments:abc:brief_enc';
    const envelope = encryptField('{"clinicalSummary":"test"}', aad, TEST_RING);
    const parts = envelope.split(':');
    const tamperedCt = parts[4]!.slice(0, -1) + (parts[4]!.endsWith('A') ? 'B' : 'A');
    const tampered = [parts[0], parts[1], parts[2], parts[3], tamperedCt].join(':');

    expect(() => decryptField(tampered, aad, TEST_RING)).toThrow();
  });

  it('decrypts envelopes created under a rotated previous key id', () => {
    const oldRing = createKeyRing({
      activeKeyId: 'k0',
      activeKeyBase64: KEY_K0,
      previousKeysBase64: {},
    });
    const aad = 'intake_submissions:rot1:answers_enc';
    const oldEnvelope = encryptField('rotated-secret-payload', aad, oldRing);

    expect(oldEnvelope.startsWith('v1:k0:')).toBe(true);
    expect(decryptField(oldEnvelope, aad, TEST_RING)).toBe('rotated-secret-payload');
  });

  it('rejects unknown key ids and malformed envelopes', () => {
    const aad = 'appointment_requests:id:patient_phone_enc';
    expect(() => decryptField('not-an-envelope', aad, TEST_RING)).toThrow(/Malformed/);
    expect(() => decryptField('v1:k99:AAAA:BBBB:CCCC', aad, TEST_RING)).toThrow(
      /Unknown encryption key/
    );
  });
});

describe('Blind indexing & phone normalization', () => {
  const secret = 's'.repeat(32);

  it('normalizes Azerbaijan local and international phone formats identically', () => {
    expect(normalizeAzPhone('(077) 712 22 71')).toBe('+994777122271');
    expect(normalizeAzPhone('077-712-22-71')).toBe('+994777122271');
    expect(normalizeAzPhone('0777122271')).toBe('+994777122271');
    expect(normalizeAzPhone('+994 77 712 22 71')).toBe('+994777122271');
    expect(normalizeAzPhone('994777122271')).toBe('+994777122271');
    expect(normalizeAzPhone('+90 532 123 45 67')).toBe('+905321234567');
  });

  it('throws on invalid short phone numbers', () => {
    expect(() => normalizeAzPhone('123')).toThrow(/Invalid phone/);
  });

  it('computes identical HMAC digests across formatting variants of the same phone', () => {
    const h1 = computePhoneHmac('(077) 712 22 71', secret);
    const h2 = computePhoneHmac('+994777122271', secret);
    const h3 = computePhoneHmac('+994777122271', 'z'.repeat(32));

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('computes deterministic IP HMAC and SHA-256 token hashes', () => {
    expect(computeIpHmac('203.0.113.10', secret)).toHaveLength(64);
    expect(computeIpHmac('203.0.113.10', secret)).toBe(computeIpHmac(' 203.0.113.10 ', secret));
    expect(hashTokenSha256('token-xyz')).toHaveLength(64);
    expect(hashTokenSha256('token-xyz')).toBe(hashTokenSha256('token-xyz'));
  });
});

describe('verifyTurnstileToken', () => {
  it('rejects empty tokens without calling Cloudflare', async () => {
    const fetcher = vi.fn();
    const res = await verifyTurnstileToken('   ', {
      secretKey: 'test-secret',
      nodeEnv: 'production',
      bypassInDev: false,
      fetcher,
    });
    expect(res.ok).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('verifies valid token against Cloudflare siteverify API', async () => {
    const fetcher = vi.fn(
      async () => new Response(JSON.stringify({ success: true }), { status: 200 })
    ) as unknown as typeof fetch;

    const res = await verifyTurnstileToken('valid-token', {
      secretKey: 'secret-key',
      remoteIp: '203.0.113.10',
      nodeEnv: 'production',
      bypassInDev: false,
      fetcher,
    });
    expect(res.ok).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('allows explicit dev bypass ONLY outside production', async () => {
    const fetcher = vi.fn();
    const devRes = await verifyTurnstileToken('dev-bypass', {
      secretKey: '',
      nodeEnv: 'development',
      bypassInDev: true,
      fetcher,
    });
    expect(devRes.ok).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();

    const prodRes = await verifyTurnstileToken('dev-bypass', {
      secretKey: '',
      nodeEnv: 'production',
      bypassInDev: true,
      fetcher,
    });
    expect(prodRes.ok).toBe(false);
  });
});

describe('verifyRequestOrigin', () => {
  it('allows same-origin POST requests matching APP_URL', () => {
    const req = new Request('https://dermatoloqparviz.az/api/appointments', {
      method: 'POST',
      headers: {
        origin: 'https://dermatoloqparviz.az',
        host: 'dermatoloqparviz.az',
      },
    });
    expect(verifyRequestOrigin(req, 'https://dermatoloqparviz.az')).toBe(true);
  });

  it('rejects cross-origin POST requests and missing Origin/Referer headers', () => {
    const evilReq = new Request('https://dermatoloqparviz.az/api/appointments', {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        host: 'dermatoloqparviz.az',
      },
    });
    expect(verifyRequestOrigin(evilReq, 'https://dermatoloqparviz.az')).toBe(false);

    const noOriginReq = new Request('https://dermatoloqparviz.az/api/appointments', {
      method: 'POST',
      headers: { host: 'dermatoloqparviz.az' },
    });
    expect(verifyRequestOrigin(noOriginReq, 'https://dermatoloqparviz.az')).toBe(false);
  });
});
