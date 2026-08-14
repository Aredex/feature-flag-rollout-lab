import type { EngineOutput } from './engine';

/** Fields that must never leave the export, even if a future change accidentally attaches them
 * to an EngineOutput. Defense in depth on top of runEngine() already never including raw payload. */
const REDACTED_KEYS = new Set([
  'payload',
  'targetingKey',
  'attributes',
  'token',
  'secret',
  'headers',
]);

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      out[key] = REDACTED_KEYS.has(key) ? '[redacted]' : redact(v);
    }
    return out;
  }
  return value;
}

export interface ExportFile {
  filename: string;
  mimeType: string;
  content: string;
}

/** Builds a JSON export of a run's evidence. Redacts sensitive-looking keys defensively and
 * never includes raw visitor payloads (EngineOutput never carries them in the first place). */
export function buildJsonExport(output: EngineOutput): ExportFile {
  const redacted = redact(output);
  return {
    filename: `${output.runId}.json`,
    mimeType: 'application/json',
    content: JSON.stringify(redacted, null, 2),
  };
}

/** Builds a human-readable Markdown export, matching the "evidencia exportable" requirement. */
export function buildMarkdownExport(output: EngineOutput): ExportFile {
  const lines: string[] = [];
  lines.push(`# Informe de ejecución — ${output.runId}`);
  lines.push('');
  lines.push(`- **Estado:** ${output.status}`);
  lines.push(`- **Escenario:** ${output.evidence.scenarioId}`);
  lines.push(`- **Versión de reglas:** ${output.evidence.rulesVersion}`);
  lines.push(`- **Resumen:** ${output.summary}`);
  if (output.simulation) {
    lines.push('');
    lines.push(`## Distribución (${output.simulation.populationSize} usuarios simulados)`);
    lines.push('');
    lines.push('| Variant | Conteo | Porcentaje |');
    lines.push('|---|---:|---:|');
    for (const metric of output.simulation.metricsByVariant) {
      lines.push(`| ${metric.variant} | ${metric.count} | ${metric.percentage}% |`);
    }
  }
  lines.push('');
  lines.push('## Hallazgos');
  lines.push('');
  if (output.findings.length === 0) {
    lines.push('_Sin hallazgos._');
  } else {
    for (const finding of output.findings) {
      lines.push(`- **[${finding.severity}] ${finding.ruleId}:** ${finding.message}`);
    }
  }
  lines.push('');
  lines.push(
    '> Este informe no contiene datos personales reales: los usuarios evaluados son sintéticos, generados de forma determinista para esta demo.',
  );
  return {
    filename: `${output.runId}.md`,
    mimeType: 'text/markdown',
    content: lines.join('\n'),
  };
}

/** Triggers a browser download for an export file. There is no server response here (the app is
 * 100% static and processes everything client-side), so `Content-Disposition: attachment` does
 * not apply; the browser-native equivalent is the anchor `download` attribute used below, which
 * forces a save-as instead of a navigation, matching the same user-facing guarantee. */
export function downloadExport(file: ExportFile): void {
  const blob = new Blob([file.content], { type: file.mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
