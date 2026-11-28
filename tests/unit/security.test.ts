import { randomBytes } from 'crypto';
import { describe, expect, it } from 'vitest';
import { redactSensitiveMetadata } from '@/core/security/audit';
import { canonicalizeJson, hashCanonicalArgs } from '@/core/security/canonical';
import { decryptSecret, encryptSecret } from '@/core/security/encryption';
import { hashPassword, verifyPassword } from '@/core/security/password';

describe('password hashing', () => {
  it('hashes and verifies valid passwords', async () => {
    const hash = await hashPassword('correct-horse-battery');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('correct-horse-battery', hash)).toBe(true);
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('rejects passwords shorter than 8 characters', async () => {
    await expect(hashPassword('short')).rejects.toThrow(/8 characters/);
  });
});

describe('AES-256-GCM encryption', () => {
  const hexKey = randomBytes(32).toString('hex');
  const b64Key = randomBytes(32).toString('base64');

  it('encrypts and decrypts secrets with hex and base64 keys', () => {
    const ct1 = encryptSecret('oauth-refresh-token-123', hexKey);
    expect(ct1).not.toContain('oauth-refresh-token-123');
    expect(decryptSecret(ct1, hexKey)).toBe('oauth-refresh-token-123');

    const ct2 = encryptSecret('secret-2', b64Key);
    expect(decryptSecret(ct2, b64Key)).toBe('secret-2');
  });

  it('fails decryption if ciphertext or auth tag is tampered', () => {
    const ct = encryptSecret('sensitive', hexKey);
    const parts = ct.split(':');
    parts[3] = Buffer.from('tampered').toString('base64');
    expect(() => decryptSecret(parts.join(':'), hexKey)).toThrow();
  });
});

describe('canonical JSON and SHA-256 hashing', () => {
  it('produces identical SHA-256 digests regardless of key insertion order', () => {
    const a = { b: 2, a: 1, nested: { z: true, y: [1, 2, { d: 'x', c: 'y' }] } };
    const b = { nested: { y: [1, 2, { c: 'y', d: 'x' }], z: true }, a: 1, b: 2 };
    expect(canonicalizeJson(a)).toBe(canonicalizeJson(b));
    expect(hashCanonicalArgs(a)).toBe(hashCanonicalArgs(b));
  });

  it('ignores undefined object properties and detects array order changes', () => {
    expect(hashCanonicalArgs({ a: 1, b: undefined })).toBe(hashCanonicalArgs({ a: 1 }));
    expect(hashCanonicalArgs({ items: [1, 2] })).not.toBe(hashCanonicalArgs({ items: [2, 1] }));
  });

  it('rejects non-finite numbers', () => {
    expect(() => canonicalizeJson({ val: Number.NaN })).toThrow();
  });
});

describe('audit metadata redaction', () => {
  it('redacts sensitive keys recursively', () => {
    const redacted = redactSensitiveMetadata({
      email: 'user@example.com',
      password: 'secret-value',
      nested: {
        apiKey: 'sk-1234',
        accessToken: 'tok-5678',
        safeField: 'ok',
      },
    });
    expect(redacted).toEqual({
      email: 'user@example.com',
      password: '[REDACTED]',
      nested: {
        apiKey: '[REDACTED]',
        accessToken: '[REDACTED]',
        safeField: 'ok',
      },
    });
  });
});
