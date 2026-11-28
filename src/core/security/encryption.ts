import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;
const FORMAT_PREFIX = 'v1';

/**
 * Parses a 32-byte encryption key from hex (64 chars) or base64.
 */
export function resolveEncryptionKey(
  rawKey: string | undefined = process.env.DATA_ENCRYPTION_KEY,
): Buffer {
  if (!rawKey) {
    throw new Error('DATA_ENCRYPTION_KEY is not configured');
  }
  const trimmed = rawKey.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const b64 = Buffer.from(trimmed, 'base64');
  if (b64.length === KEY_BYTES) {
    return b64;
  }
  throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes (64 hex chars or base64-encoded 32 bytes)');
}

/**
 * Encrypts sensitive strings (e.g., OAuth tokens) using AES-256-GCM.
 */
export function encryptSecret(plaintext: string, rawKey?: string): string {
  const key = resolveEncryptionKey(rawKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${FORMAT_PREFIX}:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts a v1 AES-256-GCM payload and verifies the authentication tag.
 */
export function decryptSecret(payload: string, rawKey?: string): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== FORMAT_PREFIX) {
    throw new Error('Invalid encrypted payload format');
  }
  const [, ivB64, tagB64, ctB64] = parts;
  const key = resolveEncryptionKey(rawKey);
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ctB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
