import { matchesAllConditions } from './conditions';
import { isWithinRollout, stableBucket } from './hash';
import type { EvaluationContext, EvaluationDetails, FeatureFlag } from './types';

/**
 * Evaluates a feature flag for a given context deterministically.
 *
 * This mirrors the shape of the OpenFeature flag evaluation API
 * (https://openfeature.dev/specification/sections/flag-evaluation/):
 * it always returns a variant plus a `reason` explaining how it was reached,
 * never throws for a well-formed flag/context pair, and is a pure function
 * (same flag + same context -> same result, forever — "sticky assignment").
 *
 * Resolution order:
 * 1. Kill switch: `flag.enabled === false` -> defaultVariant, reason DISABLED.
 *    This is a rollout control only — it must never be used as an authorization
 *    or security boundary.
 * 2. Targeting rules, in declaration order: the first rule whose conditions all
 *    match the context is evaluated for its own rollout percentage (a rule with
 *    conditions=[] matches everyone). If the context's stable bucket for that
 *    rule falls inside `rolloutPercentage`, its variant wins (reason TARGETING_MATCH).
 *    Otherwise evaluation falls through to the next rule.
 * 3. Flag-level weighted split across `variants` (reason SPLIT) when at least one
 *    variant carries positive weight.
 * 4. `defaultVariant` (reason DEFAULT).
 */
export function evaluate(flag: FeatureFlag, context: EvaluationContext): EvaluationDetails {
  const baseBucket = stableBucket(`${flag.key}:${context.targetingKey}`);

  if (!flag.enabled) {
    return {
      flagKey: flag.key,
      targetingKey: context.targetingKey,
      variant: flag.defaultVariant,
      reason: 'DISABLED',
      ruleId: null,
      bucket: baseBucket,
    };
  }

  for (const rule of flag.rules) {
    if (!matchesAllConditions(context, rule.conditions)) continue;
    const ruleBucket = stableBucket(`${flag.key}:${rule.id}:${context.targetingKey}`);
    if (isWithinRollout(ruleBucket, rule.rolloutPercentage)) {
      return {
        flagKey: flag.key,
        targetingKey: context.targetingKey,
        variant: rule.variant,
        reason: 'TARGETING_MATCH',
        ruleId: rule.id,
        bucket: ruleBucket,
      };
    }
  }

  const totalWeight = flag.variants.reduce((sum, variant) => sum + Math.max(0, variant.weight), 0);
  if (totalWeight > 0) {
    const target = (baseBucket / 10_000) * totalWeight;
    let cursor = 0;
    for (const variant of flag.variants) {
      cursor += Math.max(0, variant.weight);
      if (target < cursor) {
        return {
          flagKey: flag.key,
          targetingKey: context.targetingKey,
          variant: variant.key,
          reason: 'SPLIT',
          ruleId: null,
          bucket: baseBucket,
        };
      }
    }
  }

  return {
    flagKey: flag.key,
    targetingKey: context.targetingKey,
    variant: flag.defaultVariant,
    reason: 'DEFAULT',
    ruleId: null,
    bucket: baseBucket,
  };
}

/** Kill switch: returns a new flag with rollout disabled. Pure — does not mutate the input.
 * Explicitly NOT a security control: disabling a flag stops a rollout, it does not authorize
 * or restrict who may reach the underlying feature's code path. */
export function activateKillSwitch(flag: FeatureFlag): FeatureFlag {
  return { ...flag, enabled: false };
}

export function deactivateKillSwitch(flag: FeatureFlag): FeatureFlag {
  return { ...flag, enabled: true };
}
