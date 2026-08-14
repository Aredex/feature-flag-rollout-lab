import type { EngineOutput } from '../../domain/engine';
import { buildJsonExport, buildMarkdownExport, downloadExport } from '../../domain/export';

const STATUS_LABEL: Record<EngineOutput['status'], string> = {
  completed: 'Completado',
  partial: 'Parcial',
  failed: 'Fallido',
  cancelled: 'Cancelado',
};

const SEVERITY_LABEL: Record<string, string> = {
  info: 'Info',
  warning: 'Advertencia',
  error: 'Error',
  critical: 'Crítico',
};

interface ResultPanelProps {
  output: EngineOutput | null;
  running: boolean;
  onCancel: () => void;
}

export function ResultPanel({ output, running, onCancel }: ResultPanelProps) {
  return (
    <div className="panel" aria-live="polite">
      <h2>Resultado y explicación</h2>

      {running && (
        <div>
          <p role="status">Procesando en segundo plano (Web Worker)…</p>
          <button type="button" className="btn" onClick={onCancel}>
            Cancelar ejecución
          </button>
        </div>
      )}

      {!running && !output && (
        <p>Aún no hay resultado. Ejecuta el fixture para ver cada decisión.</p>
      )}

      {!running && output && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div>
            <span className={`status-badge status-${output.status}`}>
              {STATUS_LABEL[output.status]}
            </span>
            <p>{output.summary}</p>
            <p style={{ fontSize: '0.8rem', color: '#555' }}>
              runId: <code>{output.runId}</code> · rulesVersion:{' '}
              <code>{output.evidence.rulesVersion}</code> · scenarioId:{' '}
              <code>{output.evidence.scenarioId}</code>
            </p>
          </div>

          {output.simulation && output.simulation.metricsByVariant.length > 0 && (
            <div>
              <h3>
                Distribución observada ({output.simulation.populationSize} usuarios simulados)
              </h3>
              <table className="metrics-table">
                <caption className="visually-hidden">
                  Conteo y porcentaje de asignación por variante
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Variant</th>
                    <th scope="col">Conteo</th>
                    <th scope="col">Porcentaje</th>
                    <th scope="col">
                      <span className="visually-hidden">Representación visual</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {output.simulation.metricsByVariant.map((metric) => (
                    <tr key={metric.variant}>
                      <td>{metric.variant}</td>
                      <td>{metric.count}</td>
                      <td>{metric.percentage}%</td>
                      <td style={{ minWidth: 120 }}>
                        <div className="bar-track">
                          <div className="bar-fill" style={{ width: `${metric.percentage}%` }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <h3>Hallazgos ({output.findings.length})</h3>
            {output.findings.length === 0 ? (
              <p>Sin hallazgos.</p>
            ) : (
              <ul className="findings-list">
                {output.findings.map((finding, index) => (
                  <li
                    className="finding-item"
                    data-severity={finding.severity}
                    key={`${finding.ruleId}-${index}`}
                  >
                    <span className="severity-tag">
                      {SEVERITY_LABEL[finding.severity] ?? finding.severity}
                    </span>
                    <strong>{finding.ruleId}</strong>: {finding.message}
                    {finding.suggestion && (
                      <p style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
                        Sugerencia: {finding.suggestion}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mode-toggle">
            <button
              type="button"
              className="btn"
              onClick={() => downloadExport(buildJsonExport(output))}
            >
              Exportar JSON
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => downloadExport(buildMarkdownExport(output))}
            >
              Exportar Markdown
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
