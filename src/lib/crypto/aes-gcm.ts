import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { getServerEnv } from '@/lib/env';

const ALGORITHM = 'aes-256-gcm';
const ENVELOPE_VERSION = 'v1';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

export interface EncryptionKeyRing {
  readonly activeKeyId: string;
  readonly keys: ReadonlyMap<string, Buffer>;
}

export interface KeyRingInput {
  activeKeyId: string;
  activeKeyBase64: string;
  previousKeysBase64?: Record<string, string>;
}

function decodeAes256Key(base64Key: string, label: string): Buffer {
  const buf = Buffer.from(base64Key, 'base64');
  if (buf.length !== 32) {
    throw new Error(`Encryption key "${label}" must decode to exactly 32 bytes`);
  }
  return buf;
}

export function createKeyRing(input: KeyRingInput): EncryptionKeyRing {
  const keys = new Map<string, Buffer>();
  if (input.previousKeysBase64) {
    for (const [kid, b64] of Object.entries(input.previousKeysBase64)) {
      keys.set(kid, decodeAes256Key(b64, kid));
    }
  }
  keys.set(input.activeKeyId, decodeAes256Key(input.activeKeyBase64, input.activeKeyId));
  return {
    activeKeyId: input.activeKeyId,
    keys,
  };
}

export function getDefaultKeyRing(): EncryptionKeyRing {
  const env = getServerEnv();
  return createKeyRing({
    activeKeyId: env.CLINIC_ENCRYPTION_KEY_ID,
    activeKeyBase64: env.CLINIC_ENCRYPTION_KEY,
    previousKeysBase64: env.CLINIC_ENCRYPTION_PREVIOUS_KEYS,
  });
}

export function buildFieldAad(table: string, recordId: string, column: string): string {
  if (!table || !recordId || !column) {
    throw new Error('AAD coordinates (table, recordId, column) must be non-empty');
  }
  return `${table}:${recordId}:${column}`;
}

export function encryptField(
  plaintext: string,
  aad: string,
  keyRing: EncryptionKeyRing = getDefaultKeyRing()
): string {
  if (!aad) {
    throw new Error('AAD is required for AES-256-GCM encryption');
  }

  const key = keyRing.keys.get(keyRing.activeKeyId);
  if (!key) {
    throw new Error(`Active encryption key "${keyRing.activeKeyId}" not found in key ring`);
  }

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, 'utf8'));

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    ENVELOPE_VERSION,
    keyRing.activeKeyId,
    iv.toString('base64url'),
    authTag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join(':');
}

export function decryptField(
  envelope: string,
  aad: string,
  keyRing: EncryptionKeyRing = getDefaultKeyRing()
): string {
  if (!aad) {
    throw new Error('AAD is required for AES-256-GCM decryption');
  }

  const parts = envelope.split(':');
  if (parts.length !== 5) {
    throw new Error('Malformed encrypted field envelope');
  }

  const [version, kid, ivB64, tagB64, ctB64] = parts;
  if (version !== ENVELOPE_VERSION || !kid || !ivB64 || !tagB64 || ctB64 === undefined) {
    throw new Error('Malformed encrypted field envelope');
  }

  const key = keyRing.keys.get(kid);
  if (!key) {
    throw new Error(`Unknown encryption key id "${kid}"`);
  }

  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(ctB64, 'base64url');

  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
    throw new Error('Malformed encrypted field envelope lengths');
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
