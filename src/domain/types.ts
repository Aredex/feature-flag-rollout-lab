/**
 * Core domain types for Feature Flag Rollout Lab.
 *
 * Semantics are inspired by the OpenFeature specification
 * (https://openfeature.dev/specification/sections/flag-evaluation/) but this
 * is a local, deterministic teaching/demo implementation — not a certified
 * OpenFeature provider.
 *
 * IMPORTANT: a feature flag is a delivery/rollout mechanism, not an
 * authorization control. `enabled: false` (the kill switch) only changes
 * which variant is served; it must never be relied upon to protect data or
 * restrict access. This is surfaced explicitly in the UI copy.
 */

/** Primitive attribute value a context can carry. Nested objects/arrays are rejected by validation. */
export type AttributeValue = string | number | boolean;

/** The context an evaluation is performed for (OpenFeature calls this the "evaluation context"). */
export interface EvaluationContext {
  /** Stable identifier used for hashing. Two evaluations with the same targetingKey + flag always
   * resolve to the same variant (sticky assignment) as long as the rules are unchanged. */
  targetingKey: string;
  /** Flat key/value attributes used by targeting rule predicates. */
  attributes: Record<string, AttributeValue>;
}

export type ConditionOperator =
  'equals' | 'notEquals' | 'in' | 'notIn' | 'gte' | 'lte' | 'contains';

export interface TargetingCondition {
  attribute: string;
  operator: ConditionOperator;
  value: AttributeValue | AttributeValue[];
}

/** A targeting rule: contexts matching every condition (AND) are candidates for `variant`,
 * subject to `rolloutPercentage` of that matching subgroup (sticky per targetingKey). */
export interface TargetingRule {
  id: string;
  description: string;
  conditions: TargetingCondition[];
  /** Percentage (0-100) of the matching subgroup that receives `variant`. The rest fall through
   * to the next rule / the flag-level split / the default variant. */
  rolloutPercentage: number;
  variant: string;
}

export interface Variant {
  key: string;
  /** Relative weight for the flag-level split (no predicate). Weights are normalized. */
  weight: number;
}

export interface FeatureFlag {
  key: string;
  description: string;
  /** Kill switch. false forces every evaluation to the default variant with reason DISABLED.
   * This is a rollout control, NOT a security/authorization boundary. */
  enabled: boolean;
  defaultVariant: string;
  variants: Variant[];
  rules: TargetingRule[];
  /** SemVer version of this flag's rule set, echoed back as evidence. */
  rulesVersion: string;
}

/** OpenFeature-inspired evaluation reasons. */
export type EvaluationReason = 'DISABLED' | 'TARGETING_MATCH' | 'SPLIT' | 'DEFAULT' | 'ERROR';

export interface EvaluationDetails {
  flagKey: string;
  targetingKey: string;
  variant: string;
  reason: EvaluationReason;
  ruleId: string | null;
  /** Stable bucket in [0, 10000) derived from the hash; deterministic for the same inputs. */
  bucket: number;
  errorCode?: DomainErrorCode;
  errorMessage?: string;
}

export interface RolloutMetric {
  variant: string;
  count: number;
  percentage: number;
}

export interface ReasonMetric {
  reason: EvaluationReason;
  count: number;
  percentage: number;
}

export interface SimulationResult {
  populationSize: number;
  assignments: EvaluationDetails[];
  metricsByVariant: RolloutMetric[];
  metricsByReason: ReasonMetric[];
}

export type DomainErrorCode =
  | 'INPUT_INVALID'
  | 'LIMIT_EXCEEDED'
  | 'RUN_CANCELLED'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface ValidationIssue {
  path: string;
  message: string;
}
