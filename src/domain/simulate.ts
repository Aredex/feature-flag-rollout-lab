import { evaluate } from './evaluate';
import { LIMITS } from './limits';
import { mulberry32, seedFromString } from './rng';
import type {
  AttributeValue,
  EvaluationContext,
  FeatureFlag,
  ReasonMetric,
  RolloutMetric,
  SimulationResult,
} from './types';

const PLANS = ['free', 'starter', 'pro', 'enterprise'];
const COUNTRIES = ['ES', 'MX', 'AR', 'US', 'DE', 'FR', 'BR', 'CO'];

/** Synthesizes one deterministic fake user's evaluation context from an index and a seed.
 * Exported for tests/inspection; the same (seed, index) always produces the same context. */
export function synthesizeContext(seed: string, index: number): EvaluationContext {
  const rand = mulberry32(seedFromString(`${seed}:${index}`));
  const attributes: Record<string, AttributeValue> = {
    plan: PLANS[Math.floor(rand() * PLANS.length)] ?? 'free',
    country: COUNTRIES[Math.floor(rand() * COUNTRIES.length)] ?? 'ES',
    accountAgeDays: Math.floor(rand() * 900),
    betaOptIn: rand() < 0.3,
  };
  return { targetingKey: `sim-user-${index}`, attributes };
}

/** Cancellation signal shape used both from the UI thread and inside the Web Worker. */
export interface CancellationSignal {
  isCancelled: () => boolean;
}

export class SimulationCancelledError extends Error {
  constructor() {
    super('Simulation cancelled by visitor.');
    this.name = 'SimulationCancelledError';
  }
}

/**
 * Simulates a synthetic population of `size` fake users against `flag` and aggregates
 * deterministic assignment metrics (P25-R2, P25-R3). Cooperatively cancellable via `signal`
 * and yields to the event loop periodically so large populations do not block the UI thread
 * when run outside the Web Worker (e.g. in unit tests).
 */
export async function simulatePopulation(
  flag: FeatureFlag,
  size: number,
  options: { seed?: string; signal?: CancellationSignal } = {},
): Promise<SimulationResult> {
  if (size < LIMITS.minPopulationSize || size > LIMITS.maxPopulationSize) {
    throw new RangeError(
      `Population size must be between ${LIMITS.minPopulationSize} and ${LIMITS.maxPopulationSize}.`,
    );
  }
  const seed = options.seed ?? flag.key;
  const assignments: SimulationResult['assignments'] = [];

  for (let i = 0; i < size; i += 1) {
    if (options.signal?.isCancelled()) {
      throw new SimulationCancelledError();
    }
    const context = synthesizeContext(seed, i);
    assignments.push(evaluate(flag, context));
    if (i % 500 === 499) {
      // Yield to the event loop so the main/worker thread stays responsive and cancellable.
      await Promise.resolve();
    }
  }

  return {
    populationSize: size,
    assignments,
    metricsByVariant: aggregateByVariant(assignments),
    metricsByReason: aggregateByReason(assignments),
  };
}

function aggregateByVariant(assignments: SimulationResult['assignments']): RolloutMetric[] {
  const counts = new Map<string, number>();
  for (const assignment of assignments) {
    counts.set(assignment.variant, (counts.get(assignment.variant) ?? 0) + 1);
  }
  const total = assignments.length || 1;
  return [...counts.entries()]
    .map(([variant, count]) => ({ variant, count, percentage: round2((count / total) * 100) }))
    .sort((a, b) => b.count - a.count);
}

function aggregateByReason(assignments: SimulationResult['assignments']): ReasonMetric[] {
  const counts = new Map<string, number>();
  for (const assignment of assignments) {
    counts.set(assignment.reason, (counts.get(assignment.reason) ?? 0) + 1);
  }
  const total = assignments.length || 1;
  return [...counts.entries()]
    .map(([reason, count]) => ({
      reason: reason as ReasonMetric['reason'],
      count,
      percentage: round2((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
