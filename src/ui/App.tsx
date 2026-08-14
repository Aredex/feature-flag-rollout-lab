import { useState } from 'react';
import { FIXTURES, type FixtureId } from '../domain/fixtures';
import type { EngineOutput } from '../domain/engine';
import { useEngineWorker } from '../worker/useEngineWorker';
import { ScenarioPicker } from './components/ScenarioPicker';
import { FlagEditor } from './components/FlagEditor';
import { ResultPanel } from './components/ResultPanel';
import { HowItWorks } from './components/HowItWorks';
import { CaseStudySection } from './components/CaseStudySection';
import { PrivacyControls } from './components/PrivacyControls';

function stringifyFixture(id: FixtureId): string {
  return JSON.stringify(FIXTURES[id], null, 2);
}

export default function App() {
  const [scenarioId, setScenarioId] = useState<FixtureId>('happy-path');
  const [envelopeText, setEnvelopeText] = useState(() => stringifyFixture('happy-path'));
  const [output, setOutput] = useState<EngineOutput | null>(null);
  const { run, cancel, state } = useEngineWorker();

  function handleSelectScenario(id: FixtureId) {
    setScenarioId(id);
    setEnvelopeText(stringifyFixture(id));
    setOutput(null);
  }

  async function handleRun() {
    let input: unknown;
    try {
      input = JSON.parse(envelopeText);
    } catch (error) {
      setOutput({
        schemaVersion: '1.0.0',
        runId: 'run_parse-error',
        status: 'failed',
        summary:
          'El JSON de entrada no es válido y no pudo analizarse. Tus datos no se enviaron a ningún servidor.',
        findings: [
          {
            ruleId: 'INPUT_INVALID',
            severity: 'critical',
            message: error instanceof Error ? error.message : 'JSON inválido.',
          },
        ],
        evidence: { rulesVersion: 'unknown', scenarioId },
      });
      return;
    }

    try {
      const result = await run(input);
      setOutput(result);
    } catch (error) {
      setOutput({
        schemaVersion: '1.0.0',
        runId: 'run_worker-error',
        status: 'failed',
        summary: 'Fallo inesperado ejecutando el escenario.',
        findings: [
          {
            ruleId: 'INTERNAL_ERROR',
            severity: 'critical',
            message: error instanceof Error ? error.message : 'Error desconocido.',
          },
        ],
        evidence: { rulesVersion: 'unknown', scenarioId },
      });
    }
  }

  return (
    <>
      <a className="skip-link" href="#main-content">
        Saltar al contenido principal
      </a>
      <div className="app-shell">
        <header className="hero">
          <div className="hero-top">
            <span className="eyebrow">Feature Flag Rollout Lab</span>
          </div>
          <h1>Haz visible lo que normalmente falla en silencio.</h1>
          <p>
            Define una regla de rollout de feature flag (targeting por atributos, porcentaje,
            cohortes) y observa asignaciones y métricas deterministas sobre una población simulada —
            el mismo usuario obtiene siempre la misma variante.
          </p>
          <p style={{ fontSize: '0.85rem', color: '#555' }}>
            Usa el ejemplo incluido o carga datos propios. El modo local no los envía a ningún
            servidor.
          </p>
          <div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleRun()}
              disabled={state === 'running'}
            >
              Ejecutar escenario
            </button>
          </div>
        </header>

        <main
          id="main-content"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}
        >
          <section aria-labelledby="workbench-heading" className="section">
            <h2 id="workbench-heading" className="visually-hidden">
              Mesa de trabajo
            </h2>
            <ScenarioPicker selected={scenarioId} onSelect={handleSelectScenario} />
            <div className="workbench">
              <FlagEditor envelopeText={envelopeText} onChange={setEnvelopeText} />
              <ResultPanel output={output} running={state === 'running'} onCancel={cancel} />
            </div>
          </section>

          <HowItWorks />

          <section className="section" aria-labelledby="privacy-heading">
            <h2 id="privacy-heading">Privacidad y datos locales</h2>
            <PrivacyControls />
          </section>

          <CaseStudySection />
        </main>

        <footer className="site-footer">
          <p>
            Feature Flag Rollout Lab — demo de portafolio, sin cuentas, sin datos reales por
            defecto. Un feature flag es un mecanismo de entrega, no un control de autorización.
          </p>
        </footer>
      </div>
    </>
  );
}
