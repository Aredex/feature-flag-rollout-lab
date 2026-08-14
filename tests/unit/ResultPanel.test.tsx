import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResultPanel } from '../../src/ui/components/ResultPanel';
import type { EngineOutput } from '../../src/domain/engine';

const baseOutput: EngineOutput = {
  schemaVersion: '1.0.0',
  runId: 'run_test_1',
  status: 'completed',
  summary: 'Ejecución determinista completada',
  findings: [
    { ruleId: 'distribution', severity: 'info', message: 'Distribución observada: control 100%.' },
  ],
  evidence: { rulesVersion: '1.0.0', scenarioId: 'happy-path' },
  simulation: {
    populationSize: 10,
    metricsByVariant: [{ variant: 'control', count: 10, percentage: 100 }],
    assignmentsSample: [],
  },
};

describe('ResultPanel', () => {
  it('shows the empty state before any run', () => {
    render(<ResultPanel output={null} running={false} onCancel={() => {}} />);
    expect(screen.getByText(/Aún no hay resultado/i)).toBeInTheDocument();
  });

  it('shows a running state with a cancel button', () => {
    const onCancel = vi.fn();
    render(<ResultPanel output={null} running onCancel={onCancel} />);
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeInTheDocument();
  });

  it('renders status, findings and the distribution table when a result is available', () => {
    render(<ResultPanel output={baseOutput} running={false} onCancel={() => {}} />);
    expect(screen.getByText('Completado')).toBeInTheDocument();
    expect(screen.getByText(/Distribución observada: control 100%/)).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Variant' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar JSON/i })).toBeInTheDocument();
  });
});
