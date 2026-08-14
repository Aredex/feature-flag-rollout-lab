import { describe, expect, it } from 'vitest';
import { runEngine } from '../../src/domain/engine';
import { buildJsonExport, buildMarkdownExport } from '../../src/domain/export';
import { HAPPY_PATH_FIXTURE } from '../../src/domain/fixtures';

describe('export builders', () => {
  it('buildJsonExport produces valid, parseable JSON with the runId as filename', async () => {
    const output = await runEngine(HAPPY_PATH_FIXTURE);
    const file = buildJsonExport(output);
    expect(file.filename).toBe(`${output.runId}.json`);
    expect(file.mimeType).toBe('application/json');
    expect(() => {
      JSON.parse(file.content);
    }).not.toThrow();
  });

  it('buildMarkdownExport includes status, distribution table and a synthetic-data disclaimer', async () => {
    const output = await runEngine(HAPPY_PATH_FIXTURE);
    const file = buildMarkdownExport(output);
    expect(file.content).toContain(output.runId);
    expect(file.content).toContain('| Variant |');
    expect(file.content.toLowerCase()).toContain('sintéticos');
  });

  it('never leaks raw payload/attributes fields even if present on the output object', async () => {
    const output = await runEngine(HAPPY_PATH_FIXTURE);
    const tampered = { ...output, payload: { secret: 'do-not-leak' } } as typeof output & {
      payload: unknown;
    };
    const file = buildJsonExport(tampered);
    expect(file.content).not.toContain('do-not-leak');
  });
});
