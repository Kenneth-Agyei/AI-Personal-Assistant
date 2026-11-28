import { describe, expect, it } from 'vitest';
import { createAppError, fail, ok } from '@/lib/result';

describe('result helpers', () => {
  it('ok() returns a success Result', () => {
    const result = ok(42);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(42);
    }
  });

  it('fail() returns an error Result', () => {
    const result = fail(new Error('boom'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe('boom');
    }
  });

  it('createAppError builds structured errors', () => {
    const err = createAppError('Invalid input', 'VALIDATION_ERROR', 400);
    expect(err).toEqual({
      message: 'Invalid input',
      code: 'VALIDATION_ERROR',
      statusCode: 400,
    });
  });
});
