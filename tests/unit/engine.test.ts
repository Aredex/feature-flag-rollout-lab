import { describe, expect, it } from 'vitest';
import { runEngine } from '../../src/domain/engine';
import {
  ADVERSARIAL_FIXTURE,
  BOUNDARY_FIXTURE,
  DEPENDENCY_DOWN_FIXTURE,
  HAPPY_PATH_FIXTURE,
  INVALID_INPUT_FIXTURE,
} from '../../src/domain/fixtures';
import { LIMITS } from '../../src/domain/limits';

describe('runEngine — happy-path (P25-R1/R2)', () => {
  it('completes with evidence, findings and a variant distribution', async () => {
    const output = await runEngine(HAPPY_PATH_FIXTURE);
    expect(output.status).toBe('completed');
    expect(output.evidence.scenarioId).toBe('happy-path');
    expect(output.evidence.rulesVersion).toBe('1.0.0');
    expect(output.findings.length).toBeGreaterThan(0);
    expect(output.simulation?.populationSize).toBe(200);
    expect(output.simulation?.metricsByVariant.length).toBeGreaterThan(0);
  });

  it('is deterministic end-to-end (same input -> same distribution)', async () => {
    const a = await runEngine(HAPPY_PATH_FIXTURE);
    const b = await runEngine(HAPPY_PATH_FIXTURE);
    expect(a.simulation?.metricsByVariant).toEqual(b.simulation?.metricsByVariant);
    expect(a.status).toBe(b.status);
  });
});

describe('runEngine — invalid-input (contract errors)', () => {
  it('fails with typed INPUT_INVALID findings pointing at the bad paths', async () => {
    const output = await runEngine(INVALID_INPUT_FIXTURE);
    expect(output.status).toBe('failed');
    expect(output.findings.length).toBeGreaterThan(0);
    for (const finding of output.findings) {
      expect(finding.ruleId).toBe('INPUT_INVALID');
      expect(finding.severity).toBe('critical');
    }
  });
});

describe('runEngine — boundary (P25-R4 limits)', () => {
  it('completes exactly at the maximum supported population', async () => {
    const output = await runEngine(BOUNDARY_FIXTURE);
    expect(output.status).toBe('completed');
    expect(output.simulation?.populationSize).toBe(LIMITS.maxPopulationSize);
  });
});

describe('runEngine — adversarial (security)', () => {
  it('never executes hostile content and rejects it as invalid input', async () => {
    const output = await runEngine(ADVERSARIAL_FIXTURE);
    expect(output.status).toBe('failed');
    // The literal script tag must never appear un-neutralized as executable markup anywhere in
    // the structured output; it should only ever surface, if at all, as inert text.
    const serialized = JSON.stringify(output);
    expect(serialized).not.toContain('<script>alert');
  });
});

describe('runEngine — dependency-down (fallback)', () => {
  it('falls back to deterministic mode and reports the outage as a finding, not a crash', async () => {
    const output = await runEngine(DEPENDENCY_DOWN_FIXTURE);
    expect(output.status).toBe('partial');
    const fallbackFinding = output.findings.find((f) => f.ruleId === 'DEPENDENCY_UNAVAILABLE');
    expect(fallbackFinding).toBeDefined();
    expect(fallbackFinding?.severity).toBe('warning');
    expect(output.simulation?.populationSize).toBe(50);
  });
});

describe('runEngine — cancellation (P25-R4)', () => {
  it('reports RUN_CANCELLED with status cancelled instead of throwing', async () => {
    const signal = { isCancelled: () => true };
    const output = await runEngine(HAPPY_PATH_FIXTURE, { signal });
    expect(output.status).toBe('cancelled');
    expect(output.findings[0]?.ruleId).toBe('RUN_CANCELLED');
  });
});

describe('runEngine — kill switch (P25-R4)', () => {
  it('surfaces a kill-switch finding and forces the default variant for the whole population', async () => {
    const flag = (HAPPY_PATH_FIXTURE.payload as { flag: Record<string, unknown> }).flag;
    const killedFixture = {
      ...HAPPY_PATH_FIXTURE,
      payload: { ...HAPPY_PATH_FIXTURE.payload, flag: { ...flag, enabled: false } },
    };
    const output = await runEngine(killedFixture);
    expect(output.status).toBe('completed');
    expect(output.findings.some((f) => f.ruleId === 'kill-switch')).toBe(true);
    expect(output.simulation?.metricsByVariant).toEqual([
      { variant: 'control', count: 200, percentage: 100 },
    ]);
  });
});
