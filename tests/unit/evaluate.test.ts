import { describe, expect, it } from 'vitest';
import { activateKillSwitch, deactivateKillSwitch, evaluate } from '../../src/domain/evaluate';
import { CHECKOUT_REDESIGN_FLAG } from '../../src/domain/fixtures';
import type { EvaluationContext, FeatureFlag } from '../../src/domain/types';

function context(
  targetingKey: string,
  attributes: EvaluationContext['attributes'] = {},
): EvaluationContext {
  return { targetingKey, attributes };
}

describe('evaluate — P25-R1 deterministic rules', () => {
  it('is a pure function: same flag + same context -> same result, every time', () => {
    const ctx = context('user-1', { plan: 'pro' });
    const results = Array.from({ length: 10 }, () => evaluate(CHECKOUT_REDESIGN_FLAG, ctx));
    const [first, ...rest] = results;
    for (const result of rest) {
      expect(result).toEqual(first);
    }
  });

  it('always returns a variant, a reason, and a bucket', () => {
    const result = evaluate(CHECKOUT_REDESIGN_FLAG, context('user-1'));
    expect(result.variant).toBeTruthy();
    expect(result.reason).toBeTruthy();
    expect(typeof result.bucket).toBe('number');
  });
});

describe('evaluate — P25-R2 targeting and rollout percentage', () => {
  it('applies a 100% rule for beta opt-in users regardless of bucket', () => {
    for (let i = 0; i < 50; i += 1) {
      const result = evaluate(CHECKOUT_REDESIGN_FLAG, context(`user-${i}`, { betaOptIn: true }));
      expect(result.variant).toBe('treatment');
      expect(result.reason).toBe('TARGETING_MATCH');
      expect(result.ruleId).toBe('beta-opt-in');
    }
  });

  it('holds back a 0% rule entirely (matches condition, never wins)', () => {
    for (let i = 0; i < 50; i += 1) {
      const result = evaluate(
        CHECKOUT_REDESIGN_FLAG,
        context(`enterprise-${i}`, { plan: 'enterprise' }),
      );
      expect(result.ruleId).not.toBe('enterprise-holdback');
    }
  });

  it('falls through to the weighted split when no rule matches', () => {
    const result = evaluate(CHECKOUT_REDESIGN_FLAG, context('user-x', { plan: 'starter' }));
    expect(['control', 'treatment']).toContain(result.variant);
    expect(result.reason).toBe('SPLIT');
  });
});

describe('evaluate — P25-R3 sticky assignment stability', () => {
  it('keeps the same assignment across many evaluations for the same user', () => {
    const ctx = context('sticky-user', { plan: 'starter' });
    const first = evaluate(CHECKOUT_REDESIGN_FLAG, ctx);
    for (let i = 0; i < 20; i += 1) {
      expect(evaluate(CHECKOUT_REDESIGN_FLAG, ctx)).toEqual(first);
    }
  });

  it('is independent of property insertion order in the context object', () => {
    const a = evaluate(CHECKOUT_REDESIGN_FLAG, {
      targetingKey: 'user-order',
      attributes: { plan: 'pro', accountAgeDays: 5 },
    });
    const b = evaluate(CHECKOUT_REDESIGN_FLAG, {
      targetingKey: 'user-order',
      attributes: { accountAgeDays: 5, plan: 'pro' },
    });
    expect(a).toEqual(b);
  });
});

describe('evaluate — P25-R4 kill switch', () => {
  it('forces the default variant and reason DISABLED when the flag is off', () => {
    const disabled = activateKillSwitch(CHECKOUT_REDESIGN_FLAG);
    const result = evaluate(disabled, context('user-1', { betaOptIn: true }));
    expect(result.variant).toBe(disabled.defaultVariant);
    expect(result.reason).toBe('DISABLED');
    expect(result.ruleId).toBeNull();
  });

  it('is a pure function that does not mutate the original flag', () => {
    const original: FeatureFlag = { ...CHECKOUT_REDESIGN_FLAG };
    activateKillSwitch(original);
    expect(original.enabled).toBe(true);
  });

  it('re-enabling restores normal targeting behaviour', () => {
    const disabled = activateKillSwitch(CHECKOUT_REDESIGN_FLAG);
    const reenabled = deactivateKillSwitch(disabled);
    const result = evaluate(reenabled, context('user-1', { betaOptIn: true }));
    expect(result.reason).toBe('TARGETING_MATCH');
  });
});
