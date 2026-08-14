/**
 * Deterministic, stable hashing for sticky feature flag assignment.
 *
 * Uses FNV-1a (32-bit) — a simple, well-known non-cryptographic hash with
 * good distribution for short strings. It is intentionally NOT
 * cryptographically secure: this module must never be used for anything
 * security-sensitive (it only decides which UI variant a visitor sees).
 *
 * Determinism is the whole point: hashing the same string always produces
 * the same bucket, on any platform, in the main thread or in a Web Worker.
 */

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** Computes a 32-bit unsigned FNV-1a hash of the given string. */
export function fnv1a32(input: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    // Multiply by the FNV prime using Math.imul to stay within 32-bit semantics.
    hash = Math.imul(hash, FNV_PRIME);
  }
  // Force unsigned 32-bit.
  return hash >>> 0;
}

/** Number of discrete buckets used for percentage rollouts (0.01% resolution). */
export const BUCKET_COUNT = 10_000;

/**
 * Maps a hash key deterministically to a bucket in [0, BUCKET_COUNT).
 * The same `key` always yields the same bucket — this is the mechanism
 * behind sticky assignment: as long as the key (flag + rule + targetingKey)
 * does not change, a given user always lands in the same bucket.
 */
export function stableBucket(key: string): number {
  return fnv1a32(key) % BUCKET_COUNT;
}

/** True when `bucket` falls inside a rollout of `percentage` percent (0-100). */
export function isWithinRollout(bucket: number, percentage: number): boolean {
  const clamped = Math.max(0, Math.min(100, percentage));
  const threshold = Math.round((clamped / 100) * BUCKET_COUNT);
  return bucket < threshold;
}
