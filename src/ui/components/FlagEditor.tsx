import { useId, useState } from 'react';
import { LIMITS } from '../../domain/limits';
import {
  serializeEnvelope,
  tryParseEditableEnvelope,
  type EditableEnvelope,
} from '../envelopeEditing';

interface FlagEditorProps {
  envelopeText: string;
  onChange: (text: string) => void;
}

export function FlagEditor({ envelopeText, onChange }: FlagEditorProps) {
  const [mode, setMode] = useState<'structured' | 'json'>('structured');
  const jsonFieldId = useId();
  const parsed = tryParseEditableEnvelope(envelopeText);

  return (
    <div className="panel">
      <h2>Entrada / configuración</h2>
      <p style={{ fontSize: '0.85rem', color: '#555' }}>
        Usa el ejemplo incluido o edítalo. El modo local no envía estos datos a ningún servidor.
      </p>
      <div className="mode-toggle" role="group" aria-label="Modo de edición">
        <button
          type="button"
          className="btn"
          aria-pressed={mode === 'structured'}
          disabled={!parsed}
          onClick={() => setMode('structured')}
        >
          Editor guiado
        </button>
        <button
          type="button"
          className="btn"
          aria-pressed={mode === 'json'}
          onClick={() => setMode('json')}
        >
          JSON avanzado
        </button>
      </div>

      {mode === 'structured' && parsed && (
        <StructuredEditor
          envelope={parsed}
          onChange={(next) => onChange(serializeEnvelope(next))}
        />
      )}
      {mode === 'structured' && !parsed && (
        <p role="status">
          Esta entrada no tiene la forma editable de un flag (por ejemplo, el fixture "entrada
          inválida" es intencionalmente inválido). Cambia a JSON avanzado para verla o edítala
          directamente.
        </p>
      )}

      {mode === 'json' && (
        <div className="field">
          <label htmlFor={jsonFieldId}>
            Envoltura JSON (schemaVersion, scenarioId, payload, options)
          </label>
          <textarea
            id={jsonFieldId}
            className="code-editor code"
            spellCheck={false}
            value={envelopeText}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      )}
    </div>
  );
}

function StructuredEditor({
  envelope,
  onChange,
}: {
  envelope: EditableEnvelope;
  onChange: (next: EditableEnvelope) => void;
}) {
  const flag = envelope.payload.flag;
  const killSwitchId = useId();
  const populationId = useId();

  function update(mutator: (draft: EditableEnvelope) => void) {
    const next = structuredClone(envelope);
    mutator(next);
    onChange(next);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <div className="field">
        <label htmlFor={killSwitchId}>
          <input
            id={killSwitchId}
            type="checkbox"
            checked={flag.enabled}
            onChange={(event) =>
              update((draft) => {
                draft.payload.flag.enabled = event.target.checked;
              })
            }
          />{' '}
          Flag activo (desmarcar acciona el kill switch)
        </label>
        <p style={{ fontSize: '0.8rem', color: '#555', margin: 0 }}>
          El kill switch detiene el rollout: fuerza el variant por defecto para todo el mundo. No es
          un control de autorización ni de seguridad — solo decide qué variante de UI se sirve.
        </p>
      </div>

      <div className="field">
        <label htmlFor={populationId}>Tamaño de la población simulada</label>
        <input
          id={populationId}
          type="number"
          min={LIMITS.minPopulationSize}
          max={LIMITS.maxPopulationSize}
          value={envelope.payload.populationSize}
          onChange={(event) =>
            update((draft) => {
              draft.payload.populationSize = Number(event.target.value);
            })
          }
        />
      </div>

      <fieldset
        style={{
          border: '1px solid var(--color-border)',
          borderRadius: 8,
          padding: 'var(--space-3)',
        }}
      >
        <legend>Variantes (split ponderado sin regla)</legend>
        {flag.variants.map((variant, index) => (
          <div className="field" key={variant.key}>
            <label htmlFor={`variant-${index}`}>
              {variant.key} {variant.key === flag.defaultVariant ? '(por defecto)' : ''}
            </label>
            <input
              id={`variant-${index}`}
              type="number"
              min={0}
              value={variant.weight}
              onChange={(event) =>
                update((draft) => {
                  const target = draft.payload.flag.variants[index];
                  if (target) target.weight = Number(event.target.value);
                })
              }
            />
          </div>
        ))}
      </fieldset>

      {flag.rules.length > 0 && (
        <fieldset
          style={{
            border: '1px solid var(--color-border)',
            borderRadius: 8,
            padding: 'var(--space-3)',
          }}
        >
          <legend>Reglas de targeting</legend>
          {flag.rules.map((rule, index) => (
            <div className="rule-card" key={rule.id}>
              <strong>{rule.description}</strong>
              <span style={{ fontSize: '0.8rem', color: '#555' }}>
                Variant si coincide: <code>{rule.variant}</code>
              </span>
              <div className="field">
                <label htmlFor={`rule-${index}`}>Porcentaje de rollout del subgrupo (%)</label>
                <input
                  id={`rule-${index}`}
                  type="number"
                  min={0}
                  max={100}
                  value={rule.rolloutPercentage}
                  onChange={(event) =>
                    update((draft) => {
                      const target = draft.payload.flag.rules[index];
                      if (target) target.rolloutPercentage = Number(event.target.value);
                    })
                  }
                />
              </div>
            </div>
          ))}
        </fieldset>
      )}
    </div>
  );
}
