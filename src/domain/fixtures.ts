import { LIMITS } from './limits';
import type { EngineInputEnvelope } from './validation';
import type { FeatureFlag } from './types';

/**
 * Versioned scenario fixtures (10-estrategia-pruebas.md §Fixtures mínimos). Each fixture is a
 * complete, schema-valid EngineInputEnvelope except `invalid-input`, which is intentionally
 * malformed to exercise INPUT_INVALID. None of these fixtures contain real user data.
 */

export const CHECKOUT_REDESIGN_FLAG: FeatureFlag = {
  key: 'checkout-redesign',
  description: 'Nuevo flujo de checkout en dos pasos.',
  enabled: true,
  defaultVariant: 'control',
  rulesVersion: '1.0.0',
  variants: [
    { key: 'control', weight: 70 },
    { key: 'treatment', weight: 30 },
  ],
  rules: [
    {
      id: 'beta-opt-in',
      description: 'Usuarios que se apuntaron al programa beta ven siempre el tratamiento.',
      conditions: [{ attribute: 'betaOptIn', operator: 'equals', value: true }],
      rolloutPercentage: 100,
      variant: 'treatment',
    },
    {
      id: 'enterprise-holdback',
      description: 'Cuentas enterprise se mantienen en control mientras se valida el rollout.',
      conditions: [{ attribute: 'plan', operator: 'equals', value: 'enterprise' }],
      rolloutPercentage: 0,
      variant: 'treatment',
    },
  ],
};

export const HAPPY_PATH_FIXTURE: EngineInputEnvelope = {
  schemaVersion: '1.0.0',
  scenarioId: 'happy-path',
  options: { deterministic: true },
  payload: {
    flag: CHECKOUT_REDESIGN_FLAG,
    populationSize: 200,
  },
};

/** Intentionally invalid at several paths: bad scenarioId pattern, wrong schemaVersion,
 * missing options, and an out-of-range percentage inside the flag payload. */
export const INVALID_INPUT_FIXTURE: unknown = {
  schemaVersion: '2.0.0',
  scenarioId: 'Invalid Scenario!!',
  payload: {
    flag: {
      key: 'checkout-redesign',
      description: 'Fixture inválido a propósito.',
      enabled: true,
      defaultVariant: 'control',
      rulesVersion: '1.0.0',
      variants: [{ key: 'control', weight: 70 }],
      rules: [
        {
          id: 'bad-rule',
          description: 'Porcentaje fuera de rango.',
          conditions: [],
          rolloutPercentage: 250,
          variant: 'control',
        },
      ],
    },
    populationSize: 50,
  },
  // options is missing entirely — required by the schema.
};

/** Population size exactly at the documented boundary (LIMITS.maxPopulationSize). */
export const BOUNDARY_FIXTURE: EngineInputEnvelope = {
  schemaVersion: '1.0.0',
  scenarioId: 'boundary',
  options: { deterministic: true },
  payload: {
    flag: CHECKOUT_REDESIGN_FLAG,
    populationSize: LIMITS.maxPopulationSize,
  },
};

/** Hostile content: a script-injection attempt and an over-length string. The engine must
 * reject this via validation (INPUT_INVALID) — never render it, never execute it. */
export const ADVERSARIAL_FIXTURE: unknown = {
  schemaVersion: '1.0.0',
  scenarioId: 'adversarial',
  options: { deterministic: true },
  payload: {
    flag: {
      ...CHECKOUT_REDESIGN_FLAG,
      description: '<script>alert(document.cookie)</script>'.repeat(20),
    },
    populationSize: 10,
    contexts: [
      {
        targetingKey: 'user-xss',
        attributes: { plan: '<img src=x onerror=alert(1)>', nested: { evil: true } },
      },
    ],
  },
};

/** Simulates an optional real adapter being unreachable; the engine must fall back to the
 * deterministic local mode and report DEPENDENCY_UNAVAILABLE as a finding, not a hard crash. */
export const DEPENDENCY_DOWN_FIXTURE: EngineInputEnvelope = {
  schemaVersion: '1.0.0',
  scenarioId: 'dependency-down',
  options: { deterministic: true },
  payload: {
    flag: CHECKOUT_REDESIGN_FLAG,
    populationSize: 50,
    simulateAdapterDown: true,
  },
};

export const FIXTURES = {
  'happy-path': HAPPY_PATH_FIXTURE,
  'invalid-input': INVALID_INPUT_FIXTURE,
  boundary: BOUNDARY_FIXTURE,
  adversarial: ADVERSARIAL_FIXTURE,
  'dependency-down': DEPENDENCY_DOWN_FIXTURE,
} as const;

export type FixtureId = keyof typeof FIXTURES;
export const FIXTURE_IDS = Object.keys(FIXTURES) as FixtureId[];
