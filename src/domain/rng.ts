/**
 * Deterministic pseudo-random number generator (mulberry32) used ONLY to synthesize a fake
 * population for simulation. Never used for hashing/assignment (see hash.ts) and never used
 * for anything security-sensitive.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Simple deterministic string -> 32-bit seed, independent from the assignment hash. */
export function seedFromString(input: string): number {
  let seed = 0x2545f491;
  for (let i = 0; i < input.length; i += 1) {
    seed = Math.imul(seed ^ input.charCodeAt(i), 2654435761);
  }
  return seed >>> 0;
}
