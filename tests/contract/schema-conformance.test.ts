import { readFileSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import { describe, expect, it } from 'vitest';
import { runEngine } from '../../src/domain/engine';
import {
  ADVERSARIAL_FIXTURE,
  BOUNDARY_FIXTURE,
  DEPENDENCY_DOWN_FIXTURE,
  HAPPY_PATH_FIXTURE,
  INVALID_INPUT_FIXTURE,
} from '../../src/domain/fixtures';
import { validateEnvelope } from '../../src/domain/validation';

/**
 * ajv is used ONLY here, in tests, to confirm the hand-written validators in
 * src/domain/validation.ts never diverge from the committed JSON Schema files. It is never
 * imported by application/runtime code (see the comment at the top of validation.ts for why:
 * ajv.compile() needs `unsafe-eval`, which the production CSP forbids).
 */

function readJsonSchema(filename: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(contractsDir, filename), 'utf-8')) as Record<
    string,
    unknown
  >;
}

const contractsDir = path.resolve(__dirname, '../../contracts');
const inputSchema = readJsonSchema('input.schema.json');
const outputSchema = readJsonSchema('output.schema.json');

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validateInputSchema = ajv.compile(inputSchema);
const validateOutputSchema = ajv.compile(outputSchema);

describe('contracts/input.schema.json conformance', () => {
  const cases: [string, unknown, boolean][] = [
    ['happy-path fixture', HAPPY_PATH_FIXTURE, true],
    ['boundary fixture', BOUNDARY_FIXTURE, true],
    ['dependency-down fixture', DEPENDENCY_DOWN_FIXTURE, true],
    ['invalid-input fixture', INVALID_INPUT_FIXTURE, false],
    [
      'adversarial fixture (envelope shape is valid; domain payload rejects it separately)',
      ADVERSARIAL_FIXTURE,
      true,
    ],
  ];

  it.each(cases)(
    'ajv and the hand-written validator agree for: %s',
    (_label, fixture, expected) => {
      const ajvResult = validateInputSchema(fixture);
      const manualResult = validateEnvelope(fixture);
      expect(ajvResult).toBe(expected);
      expect(manualResult.valid).toBe(expected);
    },
  );
});

describe('contracts/output.schema.json conformance', () => {
  it('every scenario produces an EngineOutput that satisfies the published output schema', async () => {
    for (const fixture of [
      HAPPY_PATH_FIXTURE,
      BOUNDARY_FIXTURE,
      DEPENDENCY_DOWN_FIXTURE,
      INVALID_INPUT_FIXTURE,
      ADVERSARIAL_FIXTURE,
    ]) {
      const output = await runEngine(fixture);
      // Strip the UI-only `simulation` field before validating against the public contract,
      // since it is deliberately not part of contracts/output.schema.json.
      const { simulation: _simulation, ...publicOutput } = output;
      const valid = validateOutputSchema(publicOutput);
      if (!valid) {
        throw new Error(
          `Output schema violation for scenario: ${JSON.stringify(validateOutputSchema.errors)}`,
        );
      }
      expect(valid).toBe(true);
    }
  });
});
