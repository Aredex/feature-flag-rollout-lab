import { describe, expect, it } from 'vitest';
import { validateEnginePayload, validateEnvelope } from '../../src/domain/validation';
import {
  HAPPY_PATH_FIXTURE,
  INVALID_INPUT_FIXTURE,
  ADVERSARIAL_FIXTURE,
} from '../../src/domain/fixtures';

describe('validateEnvelope', () => {
  it('accepts a well-formed envelope', () => {
    const result = validateEnvelope(HAPPY_PATH_FIXTURE);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('rejects the invalid-input fixture with multiple issues (schemaVersion, scenarioId, missing options)', () => {
    const result = validateEnvelope(INVALID_INPUT_FIXTURE);
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(3);
    const paths = result.issues.map((i) => i.path);
    expect(paths).toContain('$.schemaVersion');
    expect(paths).toContain('$.scenarioId');
    expect(paths).toContain('$.options');
  });

  it('rejects unknown top-level properties (additionalProperties: false)', () => {
    const result = validateEnvelope({ ...HAPPY_PATH_FIXTURE, extra: true });
    expect(result.valid).toBe(false);
  });

  it('rejects a non-object input', () => {
    expect(validateEnvelope(null).valid).toBe(false);
    expect(validateEnvelope('nope').valid).toBe(false);
    expect(validateEnvelope(42).valid).toBe(false);
  });
});

describe('validateEnginePayload', () => {
  it('accepts the happy-path domain payload', () => {
    const envelope = validateEnvelope(HAPPY_PATH_FIXTURE);
    expect(envelope.valid).toBe(true);
    const result = validateEnginePayload(envelope.value!.payload);
    expect(result.valid).toBe(true);
    expect(result.value?.flag.key).toBe('checkout-redesign');
  });

  it('rejects the adversarial fixture (over-length description, nested attribute)', () => {
    const envelope = validateEnvelope(ADVERSARIAL_FIXTURE);
    // Envelope shape itself is valid; the domain payload is where the hostile content lives.
    expect(envelope.valid).toBe(true);
    const result = validateEnginePayload(envelope.value!.payload);
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it('rejects a population size above the limit', () => {
    const result = validateEnginePayload({
      flag: {
        key: 'x',
        description: 'x',
        enabled: true,
        defaultVariant: 'a',
        rulesVersion: '1.0.0',
        variants: [{ key: 'a', weight: 1 }],
        rules: [],
      },
      populationSize: 999_999,
    });
    expect(result.valid).toBe(false);
  });

  it('rejects a flag whose defaultVariant is not declared in variants', () => {
    const result = validateEnginePayload({
      flag: {
        key: 'x',
        description: 'x',
        enabled: true,
        defaultVariant: 'missing',
        rulesVersion: '1.0.0',
        variants: [{ key: 'a', weight: 1 }],
        rules: [],
      },
      populationSize: 10,
    });
    expect(result.valid).toBe(false);
  });
});
