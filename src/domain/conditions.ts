import type { AttributeValue, EvaluationContext, TargetingCondition } from './types';

function isComparable(value: AttributeValue): value is number {
  return typeof value === 'number';
}

/** Evaluates one targeting condition against a context's attributes. Unknown attributes never match. */
export function matchesCondition(
  context: EvaluationContext,
  condition: TargetingCondition,
): boolean {
  const actual = context.attributes[condition.attribute];
  if (actual === undefined) return false;

  switch (condition.operator) {
    case 'equals':
      return actual === condition.value;
    case 'notEquals':
      return actual !== condition.value;
    case 'in':
      return Array.isArray(condition.value) && condition.value.includes(actual);
    case 'notIn':
      return Array.isArray(condition.value) && !condition.value.includes(actual);
    case 'gte':
      return (
        isComparable(actual) &&
        !Array.isArray(condition.value) &&
        isComparable(condition.value) &&
        actual >= condition.value
      );
    case 'lte':
      return (
        isComparable(actual) &&
        !Array.isArray(condition.value) &&
        isComparable(condition.value) &&
        actual <= condition.value
      );
    case 'contains':
      return (
        typeof actual === 'string' &&
        typeof condition.value === 'string' &&
        actual.includes(condition.value)
      );
    default:
      return false;
  }
}

/** A rule matches when ALL of its conditions match (logical AND). No conditions means "always matches". */
export function matchesAllConditions(
  context: EvaluationContext,
  conditions: TargetingCondition[],
): boolean {
  return conditions.every((condition) => matchesCondition(context, condition));
}
