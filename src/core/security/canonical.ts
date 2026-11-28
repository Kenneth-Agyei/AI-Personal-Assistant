import { createHash } from 'crypto';

/**
 * Recursively produces canonical JSON with sorted object keys for deterministic hashing.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null) return 'null';
  const kind = typeof value;
  if (kind === 'boolean' || kind === 'string') {
    return JSON.stringify(value);
  }
  if (kind === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Cannot canonicalize non-finite number');
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => (item === undefined ? 'null' : canonicalizeJson(item)));
    return `[${items.join(',')}]`;
  }
  if (kind === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const pairs = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(record[k])}`);
    return `{${pairs.join(',')}}`;
  }
  throw new Error(`Cannot canonicalize unsupported type: ${kind}`);
}

/**
 * Computes the SHA-256 hex digest of canonicalized tool arguments.
 */
export function hashCanonicalArgs(args: unknown): string {
  const canonical = canonicalizeJson(args ?? {});
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}
