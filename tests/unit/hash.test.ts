import { describe, expect, it } from 'vitest';
import { BUCKET_COUNT, fnv1a32, isWithinRollout, stableBucket } from '../../src/domain/hash';

describe('fnv1a32', () => {
  it('is deterministic for the same input', () => {
    expect(fnv1a32('checkout-redesign:user-1')).toBe(fnv1a32('checkout-redesign:user-1'));
  });

  it('produces different hashes for different inputs (no trivial collisions on close inputs)', () => {
    expect(fnv1a32('flag:user-1')).not.toBe(fnv1a32('flag:user-2'));
  });

  it('always returns an unsigned 32-bit integer', () => {
    for (const input of ['', 'a', 'a very long string '.repeat(50), '🚀 unicode']) {
      const hash = fnv1a32(input);
      expect(hash).toBeGreaterThanOrEqual(0);
      expect(hash).toBeLessThanOrEqual(0xffffffff);
      expect(Number.isInteger(hash)).toBe(true);
    }
  });
});

describe('stableBucket', () => {
  it('is stable across repeated calls (sticky assignment foundation)', () => {
    const key = 'checkout-redesign:sim-user-42';
    const first = stableBucket(key);
    const second = stableBucket(key);
    expect(first).toBe(second);
  });

  it('stays within [0, BUCKET_COUNT)', () => {
    for (let i = 0; i < 200; i += 1) {
      const bucket = stableBucket(`flag:user-${i}`);
      expect(bucket).toBeGreaterThanOrEqual(0);
      expect(bucket).toBeLessThan(BUCKET_COUNT);
    }
  });

  it('produces a roughly uniform distribution over many keys', () => {
    const buckets = Array.from({ length: 5000 }, (_, i) => stableBucket(`flag:user-${i}`));
    const inFirstHalf = buckets.filter((b) => b < BUCKET_COUNT / 2).length;
    // Allow generous slack; this is a sanity check, not a statistical proof.
    expect(inFirstHalf).toBeGreaterThan(2000);
    expect(inFirstHalf).toBeLessThan(3000);
  });
});

describe('isWithinRollout', () => {
  it('includes nobody at 0%', () => {
    expect(isWithinRollout(0, 0)).toBe(false);
    expect(isWithinRollout(9999, 0)).toBe(false);
  });

  it('includes everybody at 100%', () => {
    expect(isWithinRollout(0, 100)).toBe(true);
    expect(isWithinRollout(9999, 100)).toBe(true);
  });

  it('respects the boundary at the exact threshold', () => {
    // 50% of 10000 buckets = threshold 5000; bucket 4999 is in, 5000 is out.
    expect(isWithinRollout(4999, 50)).toBe(true);
    expect(isWithinRollout(5000, 50)).toBe(false);
  });

  it('clamps out-of-range percentages instead of throwing', () => {
    expect(isWithinRollout(0, -10)).toBe(false);
    expect(isWithinRollout(0, 250)).toBe(true);
  });
});
