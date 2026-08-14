/**
 * Hand-written validators for contracts/input.schema.json and the domain-specific payload shape.
 *
 * Deliberately NOT using ajv (or any JSON Schema compiler) at runtime: ajv.compile() generates
 * code via `new Function(...)`, which is incompatible with the strict CSP used in production
 * (`script-src 'self'`, no `unsafe-eval`) and with the Cloudflare Worker runtime. ajv is used
 * only in tests (tests/contract) to confirm this hand-written validator never diverges from the
 * committed JSON Schema files.
 */
import { LIMITS } from './limits';
import type {
  AttributeValue,
  ConditionOperator,
  EvaluationContext,
  FeatureFlag,
  TargetingCondition,
  TargetingRule,
  ValidationIssue,
  Variant,
} from './types';

export interface EngineInputEnvelope {
  schemaVersion: '1.0.0';
  scenarioId: string;
  payload: Record<string, unknown>;
  options: { deterministic: boolean };
}

export interface ValidationResult<T> {
  valid: boolean;
  issues: ValidationIssue[];
  value: T | null;
}

const SCENARIO_ID_PATTERN = /^[a-z0-9-]+$/;
const KEY_PATTERN = /^[a-zA-Z0-9._-]+$/;
const CONDITION_OPERATORS: ConditionOperator[] = [
  'equals',
  'notEquals',
  'in',
  'notIn',
  'gte',
  'lte',
  'contains',
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validates the top-level envelope against contracts/input.schema.json. */
export function validateEnvelope(input: unknown): ValidationResult<EngineInputEnvelope> {
  const issues: ValidationIssue[] = [];

  if (!isPlainObject(input)) {
    return {
      valid: false,
      issues: [{ path: '$', message: 'La entrada debe ser un objeto.' }],
      value: null,
    };
  }

  const allowedKeys = ['schemaVersion', 'scenarioId', 'payload', 'options'];
  for (const key of Object.keys(input)) {
    if (!allowedKeys.includes(key)) {
      issues.push({ path: `$.${key}`, message: `Propiedad no permitida: ${key}.` });
    }
  }

  if (input.schemaVersion !== '1.0.0') {
    issues.push({
      path: '$.schemaVersion',
      message: 'schemaVersion debe ser exactamente "1.0.0".',
    });
  }

  if (
    typeof input.scenarioId !== 'string' ||
    input.scenarioId.length < 1 ||
    input.scenarioId.length > 80 ||
    !SCENARIO_ID_PATTERN.test(input.scenarioId)
  ) {
    issues.push({
      path: '$.scenarioId',
      message: 'scenarioId debe ser minúsculas/números/guiones, de 1 a 80 caracteres.',
    });
  }

  if (!isPlainObject(input.payload)) {
    issues.push({ path: '$.payload', message: 'payload debe ser un objeto.' });
  } else if (Object.keys(input.payload).length > LIMITS.payloadMaxProperties) {
    issues.push({
      path: '$.payload',
      message: `payload excede el máximo de ${LIMITS.payloadMaxProperties} propiedades.`,
    });
  }

  if (!isPlainObject(input.options)) {
    issues.push({ path: '$.options', message: 'options debe ser un objeto.' });
  } else {
    const optionKeys = Object.keys(input.options);
    for (const key of optionKeys) {
      if (key !== 'deterministic') {
        issues.push({ path: `$.options.${key}`, message: `Propiedad no permitida: ${key}.` });
      }
    }
    if (typeof input.options.deterministic !== 'boolean') {
      issues.push({
        path: '$.options.deterministic',
        message: 'options.deterministic debe ser booleano.',
      });
    }
  }

  if (issues.length > 0 || !isPlainObject(input.payload) || !isPlainObject(input.options)) {
    return { valid: false, issues, value: null };
  }

  return {
    valid: true,
    issues: [],
    value: {
      schemaVersion: '1.0.0',
      scenarioId: input.scenarioId as string,
      payload: input.payload,
      options: { deterministic: input.options.deterministic as boolean },
    },
  };
}

export interface EnginePayload {
  flag: FeatureFlag;
  populationSize: number;
  contexts: EvaluationContext[];
}

function validateAttributeValue(
  path: string,
  value: unknown,
  issues: ValidationIssue[],
): value is AttributeValue {
  if (typeof value === 'string') {
    if (value.length > LIMITS.maxStringLength) {
      issues.push({
        path,
        message: `Texto demasiado largo (máximo ${LIMITS.maxStringLength} caracteres).`,
      });
      return false;
    }
    return true;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return true;
  issues.push({ path, message: 'Los atributos deben ser texto, número o booleano (sin anidar).' });
  return false;
}

function validateAttributes(
  path: string,
  value: unknown,
  issues: ValidationIssue[],
): Record<string, AttributeValue> | null {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'attributes debe ser un objeto plano.' });
    return null;
  }
  const result: Record<string, AttributeValue> = {};
  let ok = true;
  for (const [key, raw] of Object.entries(value)) {
    if (isPlainObject(raw) || Array.isArray(raw)) {
      issues.push({
        path: `${path}.${key}`,
        message: 'Los atributos no admiten anidamiento (profundidad máxima 1).',
      });
      ok = false;
      continue;
    }
    if (validateAttributeValue(`${path}.${key}`, raw, issues)) {
      result[key] = raw;
    } else {
      ok = false;
    }
  }
  return ok ? result : null;
}

function validateCondition(
  path: string,
  value: unknown,
  issues: ValidationIssue[],
): TargetingCondition | null {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'Cada condición debe ser un objeto.' });
    return null;
  }
  const { attribute, operator, value: condValue } = value;
  if (typeof attribute !== 'string' || attribute.length === 0) {
    issues.push({ path: `${path}.attribute`, message: 'attribute es obligatorio.' });
    return null;
  }
  if (
    typeof operator !== 'string' ||
    !CONDITION_OPERATORS.includes(operator as ConditionOperator)
  ) {
    issues.push({
      path: `${path}.operator`,
      message: `operator debe ser uno de: ${CONDITION_OPERATORS.join(', ')}.`,
    });
    return null;
  }
  const isArrayValue = Array.isArray(condValue);
  const isScalarValue =
    typeof condValue === 'string' ||
    typeof condValue === 'number' ||
    typeof condValue === 'boolean';
  if (!isArrayValue && !isScalarValue) {
    issues.push({
      path: `${path}.value`,
      message: 'value debe ser texto/número/booleano o un arreglo de estos.',
    });
    return null;
  }
  return {
    attribute,
    operator: operator as ConditionOperator,
    value: condValue as TargetingCondition['value'],
  };
}

function validateRule(
  path: string,
  value: unknown,
  issues: ValidationIssue[],
): TargetingRule | null {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'Cada regla debe ser un objeto.' });
    return null;
  }
  const { id, description, conditions, rolloutPercentage, variant } = value;
  if (typeof id !== 'string' || !KEY_PATTERN.test(id)) {
    issues.push({ path: `${path}.id`, message: 'id de regla inválido.' });
    return null;
  }
  if (typeof description !== 'string' || description.length > LIMITS.maxStringLength) {
    issues.push({ path: `${path}.description`, message: 'description inválida.' });
    return null;
  }
  if (!Array.isArray(conditions) || conditions.length > LIMITS.maxConditionsPerRule) {
    issues.push({
      path: `${path}.conditions`,
      message: `conditions debe ser un arreglo (máx ${LIMITS.maxConditionsPerRule}).`,
    });
    return null;
  }
  const parsedConditions: TargetingCondition[] = [];
  for (let i = 0; i < conditions.length; i += 1) {
    const parsed = validateCondition(`${path}.conditions[${i}]`, conditions[i], issues);
    if (!parsed) return null;
    parsedConditions.push(parsed);
  }
  if (typeof rolloutPercentage !== 'number' || rolloutPercentage < 0 || rolloutPercentage > 100) {
    issues.push({
      path: `${path}.rolloutPercentage`,
      message: 'rolloutPercentage debe estar entre 0 y 100.',
    });
    return null;
  }
  if (typeof variant !== 'string' || !KEY_PATTERN.test(variant)) {
    issues.push({ path: `${path}.variant`, message: 'variant de la regla inválido.' });
    return null;
  }
  return { id, description, conditions: parsedConditions, rolloutPercentage, variant };
}

function validateVariant(path: string, value: unknown, issues: ValidationIssue[]): Variant | null {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'Cada variante debe ser un objeto.' });
    return null;
  }
  const { key, weight } = value;
  if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
    issues.push({ path: `${path}.key`, message: 'key de variante inválida.' });
    return null;
  }
  if (typeof weight !== 'number' || weight < 0) {
    issues.push({ path: `${path}.weight`, message: 'weight debe ser un número >= 0.' });
    return null;
  }
  return { key, weight };
}

function validateFlag(path: string, value: unknown, issues: ValidationIssue[]): FeatureFlag | null {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'flag debe ser un objeto.' });
    return null;
  }
  const { key, description, enabled, defaultVariant, variants, rules, rulesVersion } = value;

  if (typeof key !== 'string' || key.length === 0 || key.length > 80 || !KEY_PATTERN.test(key)) {
    issues.push({
      path: `${path}.key`,
      message: 'flag.key inválido (usa letras, números, ._- y hasta 80 caracteres).',
    });
  }
  if (typeof description !== 'string' || description.length > LIMITS.maxStringLength) {
    issues.push({
      path: `${path}.description`,
      message: `flag.description inválida (máx ${LIMITS.maxStringLength}).`,
    });
  }
  if (typeof enabled !== 'boolean') {
    issues.push({ path: `${path}.enabled`, message: 'flag.enabled debe ser booleano.' });
  }
  if (typeof defaultVariant !== 'string' || !KEY_PATTERN.test(defaultVariant)) {
    issues.push({ path: `${path}.defaultVariant`, message: 'flag.defaultVariant inválido.' });
  }
  if (typeof rulesVersion !== 'string' || rulesVersion.length === 0) {
    issues.push({ path: `${path}.rulesVersion`, message: 'flag.rulesVersion es obligatorio.' });
  }
  if (!Array.isArray(variants) || variants.length === 0 || variants.length > LIMITS.maxVariants) {
    issues.push({
      path: `${path}.variants`,
      message: `flag.variants debe tener entre 1 y ${LIMITS.maxVariants} elementos.`,
    });
  }
  if (!Array.isArray(rules) || rules.length > LIMITS.maxRules) {
    issues.push({
      path: `${path}.rules`,
      message: `flag.rules debe ser un arreglo (máx ${LIMITS.maxRules}).`,
    });
  }

  if (issues.length > 0) return null;

  const parsedVariants: Variant[] = [];
  for (let i = 0; i < (variants as unknown[]).length; i += 1) {
    const parsed = validateVariant(`${path}.variants[${i}]`, (variants as unknown[])[i], issues);
    if (!parsed) return null;
    parsedVariants.push(parsed);
  }
  const variantKeys = new Set(parsedVariants.map((v) => v.key));
  if (!variantKeys.has(defaultVariant as string)) {
    issues.push({
      path: `${path}.defaultVariant`,
      message: 'defaultVariant debe existir en variants.',
    });
    return null;
  }

  const parsedRules: TargetingRule[] = [];
  for (let i = 0; i < (rules as unknown[]).length; i += 1) {
    const parsed = validateRule(`${path}.rules[${i}]`, (rules as unknown[])[i], issues);
    if (!parsed) return null;
    parsedRules.push(parsed);
  }

  return {
    key: key as string,
    description: description as string,
    enabled: enabled as boolean,
    defaultVariant: defaultVariant as string,
    variants: parsedVariants,
    rules: parsedRules,
    rulesVersion: rulesVersion as string,
  };
}

function validateContext(
  path: string,
  value: unknown,
  issues: ValidationIssue[],
): EvaluationContext | null {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'context debe ser un objeto.' });
    return null;
  }
  const { targetingKey, attributes } = value;
  if (typeof targetingKey !== 'string' || targetingKey.length === 0 || targetingKey.length > 200) {
    issues.push({
      path: `${path}.targetingKey`,
      message: 'targetingKey es obligatorio (máx 200 caracteres).',
    });
    return null;
  }
  const parsedAttributes = validateAttributes(`${path}.attributes`, attributes ?? {}, issues);
  if (!parsedAttributes) return null;
  return { targetingKey, attributes: parsedAttributes };
}

/**
 * Validates the domain-specific payload carried inside the generic envelope's `payload` field:
 * `{ flag, populationSize, contexts? }`. Returns typed, safe values ready for the engine.
 */
export function validateEnginePayload(
  payload: Record<string, unknown>,
): ValidationResult<EnginePayload> {
  const issues: ValidationIssue[] = [];

  const flag = validateFlag('$.payload.flag', payload.flag, issues);
  if (issues.length > 0 || !flag) return { valid: false, issues, value: null };

  const populationSize = payload.populationSize;
  if (typeof populationSize !== 'number' || !Number.isInteger(populationSize)) {
    issues.push({
      path: '$.payload.populationSize',
      message: 'populationSize debe ser un entero.',
    });
    return { valid: false, issues, value: null };
  }
  if (populationSize < LIMITS.minPopulationSize || populationSize > LIMITS.maxPopulationSize) {
    issues.push({
      path: '$.payload.populationSize',
      message: `populationSize debe estar entre ${LIMITS.minPopulationSize} y ${LIMITS.maxPopulationSize}.`,
    });
    return { valid: false, issues, value: null };
  }

  const contexts: EvaluationContext[] = [];
  if (payload.contexts !== undefined) {
    if (!Array.isArray(payload.contexts) || payload.contexts.length > LIMITS.maxPopulationSize) {
      issues.push({
        path: '$.payload.contexts',
        message: 'contexts debe ser un arreglo dentro del límite de población.',
      });
      return { valid: false, issues, value: null };
    }
    for (let i = 0; i < payload.contexts.length; i += 1) {
      const parsed = validateContext(`$.payload.contexts[${i}]`, payload.contexts[i], issues);
      if (!parsed) return { valid: false, issues, value: null };
      contexts.push(parsed);
    }
  }

  return { valid: true, issues: [], value: { flag, populationSize, contexts } };
}
