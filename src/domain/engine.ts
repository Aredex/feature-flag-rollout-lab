import { evaluate } from './evaluate';
import { LIMITS } from './limits';
import {
  simulatePopulation,
  SimulationCancelledError,
  synthesizeContext,
  type CancellationSignal,
} from './simulate';
import type { EvaluationDetails, RolloutMetric } from './types';
import { validateEnginePayload, validateEnvelope } from './validation';

export type OutputStatus = 'completed' | 'partial' | 'failed' | 'cancelled';
export type FindingSeverity = 'info' | 'warning' | 'error' | 'critical';

export interface Finding {
  ruleId: string;
  severity: FindingSeverity;
  message: string;
  evidencePath?: string;
  suggestion?: string;
}

export interface EngineOutput {
  schemaVersion: '1.0.0';
  runId: string;
  status: OutputStatus;
  summary: string;
  findings: Finding[];
  evidence: { rulesVersion: string; scenarioId: string };
  /** Not part of the public contract envelope, kept for the UI to render charts/tables without
   * re-deriving them from findings text. Always redacted of any real user data (it only ever
   * contains synthetic/simulated contexts). */
  simulation?: {
    populationSize: number;
    metricsByVariant: RolloutMetric[];
    assignmentsSample: EvaluationDetails[];
  };
}

function makeRunId(scenarioId: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `run_${scenarioId}_${Date.now()}_${random}`;
}

/**
 * Orchestrates one end-to-end run: validate envelope -> validate domain payload -> evaluate/
 * simulate -> build an EngineOutput matching contracts/output.schema.json. Never throws for
 * expected domain conditions (invalid input, limits, cancellation, adapter down) — those map to
 * a `status` and typed findings instead, so the UI always has something safe to render.
 */
export async function runEngine(
  rawInput: unknown,
  options: { signal?: CancellationSignal } = {},
): Promise<EngineOutput> {
  const envelopeResult = validateEnvelope(rawInput);
  if (!envelopeResult.valid || !envelopeResult.value) {
    return {
      schemaVersion: '1.0.0',
      runId: makeRunId('invalid'),
      status: 'failed',
      summary: 'La entrada no cumple el contrato de envoltura. Revisa los campos señalados.',
      findings: envelopeResult.issues.slice(0, LIMITS.maxFindings).map((issue) => ({
        ruleId: 'INPUT_INVALID',
        severity: 'critical' as const,
        message: issue.message,
        evidencePath: issue.path,
      })),
      evidence: { rulesVersion: 'unknown', scenarioId: 'unknown' },
    };
  }

  const envelope = envelopeResult.value;
  const payloadResult = validateEnginePayload(envelope.payload);
  if (!payloadResult.valid || !payloadResult.value) {
    return {
      schemaVersion: '1.0.0',
      runId: makeRunId(envelope.scenarioId),
      status: 'failed',
      summary: 'La entrada no cumple el contrato del dominio. Revisa los campos señalados.',
      findings: payloadResult.issues.slice(0, LIMITS.maxFindings).map((issue) => ({
        ruleId: 'INPUT_INVALID',
        severity: 'critical' as const,
        message: issue.message,
        evidencePath: issue.path,
      })),
      evidence: { rulesVersion: 'unknown', scenarioId: envelope.scenarioId },
    };
  }

  const { flag, populationSize, contexts } = payloadResult.value;
  const findings: Finding[] = [];
  const simulateAdapterDown = envelope.payload.simulateAdapterDown === true;

  if (simulateAdapterDown) {
    findings.push({
      ruleId: 'DEPENDENCY_UNAVAILABLE',
      severity: 'warning',
      message:
        'El adaptador real (opcional) no respondió. Se activó automáticamente el modo determinista local; ningún dato salió del navegador.',
      suggestion: 'Reintenta más tarde o continúa en modo determinista: los resultados no cambian.',
    });
  }

  if (!flag.enabled) {
    findings.push({
      ruleId: 'kill-switch',
      severity: 'info',
      message:
        'El kill switch está activo: todas las asignaciones caen al variant por defecto. Recuerda: esto detiene un rollout, no es un control de autorización.',
    });
  }

  try {
    let result;
    try {
      result = await simulatePopulation(flag, populationSize, { signal: options.signal });
    } catch (error) {
      if (error instanceof SimulationCancelledError) {
        return {
          schemaVersion: '1.0.0',
          runId: makeRunId(envelope.scenarioId),
          status: 'cancelled',
          summary: 'La ejecución fue cancelada por el visitante antes de completarse.',
          findings: [{ ruleId: 'RUN_CANCELLED', severity: 'info', message: error.message }],
          evidence: { rulesVersion: flag.rulesVersion, scenarioId: envelope.scenarioId },
        };
      }
      throw error;
    }

    // If explicit contexts were provided, evaluate them individually and surface each as
    // evidence (used by the "explore one decision" UI flow), on top of the population metrics.
    const explicitAssignments = contexts.map((context) => evaluate(flag, context));

    for (const rule of flag.rules) {
      const matchCount = result.assignments.filter((a) => a.ruleId === rule.id).length;
      findings.push({
        ruleId: rule.id,
        severity: 'info',
        message: `Regla "${rule.description}": ${matchCount} de ${result.populationSize} usuarios simulados recibieron "${rule.variant}" por esta regla (objetivo ${rule.rolloutPercentage}% del subgrupo que cumple sus condiciones).`,
        evidencePath: `$.simulation.assignments[?ruleId=='${rule.id}']`,
      });
    }

    const distributionSummary = result.metricsByVariant
      .map((m) => `${m.variant}: ${m.count} (${m.percentage}%)`)
      .join(', ');
    findings.push({
      ruleId: 'distribution',
      severity: 'info',
      message: `Distribución observada sobre ${result.populationSize} usuarios simulados: ${distributionSummary}.`,
      evidencePath: '$.simulation.metricsByVariant',
    });

    return {
      schemaVersion: '1.0.0',
      runId: makeRunId(envelope.scenarioId),
      status: simulateAdapterDown ? 'partial' : 'completed',
      summary: simulateAdapterDown
        ? 'Ejecución completada en modo determinista tras un fallo simulado del adaptador real.'
        : 'Ejecución determinista completada.',
      findings: findings.slice(0, LIMITS.maxFindings),
      evidence: { rulesVersion: flag.rulesVersion, scenarioId: envelope.scenarioId },
      simulation: {
        populationSize: result.populationSize,
        metricsByVariant: result.metricsByVariant,
        assignmentsSample: [...explicitAssignments, ...result.assignments.slice(0, 50)],
      },
    };
  } catch (error) {
    const correlationId = makeRunId('error');
    // Never log the raw input here — only a correlation id, matching 08-seguridad-privacidad.md.
    return {
      schemaVersion: '1.0.0',
      runId: correlationId,
      status: 'failed',
      summary: `Fallo no clasificado. ID de correlación: ${correlationId}.`,
      findings: [
        {
          ruleId: 'INTERNAL_ERROR',
          severity: 'critical',
          message: error instanceof Error ? error.message : 'Error desconocido.',
        },
      ],
      evidence: { rulesVersion: flag.rulesVersion, scenarioId: envelope.scenarioId },
    };
  }
}

export { synthesizeContext };
