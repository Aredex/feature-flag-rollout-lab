import { describe, expect, it } from 'vitest';
import {
  simulatePopulation,
  SimulationCancelledError,
  synthesizeContext,
} from '../../src/domain/simulate';
import { CHECKOUT_REDESIGN_FLAG } from '../../src/domain/fixtures';
import { LIMITS } from '../../src/domain/limits';

describe('synthesizeContext', () => {
  it('is deterministic for the same seed and index', () => {
    expect(synthesizeContext('seed', 3)).toEqual(synthesizeContext('seed', 3));
  });

  it('produces different contexts for different indices most of the time', () => {
    const a = synthesizeContext('seed', 1);
    const b = synthesizeContext('seed', 2);
    expect(a.targetingKey).not.toBe(b.targetingKey);
  });
});

describe('simulatePopulation — P25-R2/R3 population simulation', () => {
  it('returns exactly `size` assignments with variant/reason metrics that sum to 100%', async () => {
    const result = await simulatePopulation(CHECKOUT_REDESIGN_FLAG, 300);
    expect(result.assignments).toHaveLength(300);
    const totalPct = result.metricsByVariant.reduce((sum, m) => sum + m.percentage, 0);
    expect(totalPct).toBeGreaterThan(99);
    expect(totalPct).toBeLessThan(101);
  });

  it('is fully deterministic for the same flag and seed', async () => {
    const a = await simulatePopulation(CHECKOUT_REDESIGN_FLAG, 150, { seed: 'fixed-seed' });
    const b = await simulatePopulation(CHECKOUT_REDESIGN_FLAG, 150, { seed: 'fixed-seed' });
    expect(a.metricsByVariant).toEqual(b.metricsByVariant);
    expect(a.assignments).toEqual(b.assignments);
  });

  it('rejects a population size above the documented limit', async () => {
    await expect(
      simulatePopulation(CHECKOUT_REDESIGN_FLAG, LIMITS.maxPopulationSize + 1),
    ).rejects.toThrow(RangeError);
  });

  it('accepts a population size exactly at the boundary', async () => {
    const result = await simulatePopulation(CHECKOUT_REDESIGN_FLAG, LIMITS.maxPopulationSize);
    expect(result.populationSize).toBe(LIMITS.maxPopulationSize);
  });

  it('supports cooperative cancellation', async () => {
    let cancelled = false;
    const signal = { isCancelled: () => cancelled };
    const promise = simulatePopulation(CHECKOUT_REDESIGN_FLAG, LIMITS.maxPopulationSize, {
      signal,
    });
    cancelled = true;
    await expect(promise).rejects.toBeInstanceOf(SimulationCancelledError);
  });
});
