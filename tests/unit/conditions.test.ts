import { describe, expect, it } from 'vitest';
import { matchesAllConditions, matchesCondition } from '../../src/domain/conditions';
import type { EvaluationContext } from '../../src/domain/types';

const ctx: EvaluationContext = {
  targetingKey: 'u1',
  attributes: { plan: 'pro', age: 30, betaOptIn: true },
};

describe('matchesCondition', () => {
  it('equals / notEquals', () => {
    expect(matchesCondition(ctx, { attribute: 'plan', operator: 'equals', value: 'pro' })).toBe(
      true,
    );
    expect(matchesCondition(ctx, { attribute: 'plan', operator: 'equals', value: 'free' })).toBe(
      false,
    );
    expect(matchesCondition(ctx, { attribute: 'plan', operator: 'notEquals', value: 'free' })).toBe(
      true,
    );
  });

  it('in / notIn', () => {
    expect(
      matchesCondition(ctx, { attribute: 'plan', operator: 'in', value: ['pro', 'enterprise'] }),
    ).toBe(true);
    expect(matchesCondition(ctx, { attribute: 'plan', operator: 'notIn', value: ['free'] })).toBe(
      true,
    );
  });

  it('gte / lte on numbers', () => {
    expect(matchesCondition(ctx, { attribute: 'age', operator: 'gte', value: 30 })).toBe(true);
    expect(matchesCondition(ctx, { attribute: 'age', operator: 'gte', value: 31 })).toBe(false);
    expect(matchesCondition(ctx, { attribute: 'age', operator: 'lte', value: 30 })).toBe(true);
  });

  it('contains on strings', () => {
    expect(matchesCondition(ctx, { attribute: 'plan', operator: 'contains', value: 'ro' })).toBe(
      true,
    );
  });

  it('unknown attributes never match', () => {
    expect(matchesCondition(ctx, { attribute: 'missing', operator: 'equals', value: 'x' })).toBe(
      false,
    );
  });
});

describe('matchesAllConditions', () => {
  it('requires every condition to hold (AND)', () => {
    expect(
      matchesAllConditions(ctx, [
        { attribute: 'plan', operator: 'equals', value: 'pro' },
        { attribute: 'betaOptIn', operator: 'equals', value: true },
      ]),
    ).toBe(true);
    expect(
      matchesAllConditions(ctx, [
        { attribute: 'plan', operator: 'equals', value: 'pro' },
        { attribute: 'betaOptIn', operator: 'equals', value: false },
      ]),
    ).toBe(false);
  });

  it('an empty condition list always matches', () => {
    expect(matchesAllConditions(ctx, [])).toBe(true);
  });
});
