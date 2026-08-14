import { FIXTURE_IDS, type FixtureId } from '../../domain/fixtures';

const LABELS: Record<FixtureId, string> = {
  'happy-path': 'Caso feliz',
  'invalid-input': 'Entrada inválida',
  boundary: 'Límite',
  adversarial: 'Adversarial',
  'dependency-down': 'Adaptador caído',
};

const DESCRIPTIONS: Record<FixtureId, string> = {
  'happy-path': 'Flag válido, 200 usuarios simulados, sin advertencias.',
  'invalid-input': 'Envoltura con varios campos inválidos a propósito.',
  boundary: 'Población exactamente en el límite máximo soportado.',
  adversarial: 'Contenido hostil (intento de inyección) en la entrada.',
  'dependency-down': 'El adaptador real falla y se activa el modo determinista.',
};

interface ScenarioPickerProps {
  selected: FixtureId;
  onSelect: (id: FixtureId) => void;
}

export function ScenarioPicker({ selected, onSelect }: ScenarioPickerProps) {
  return (
    <div>
      <div className="field">
        <label id="scenario-picker-label">Escenario</label>
        <div className="scenario-list" role="group" aria-labelledby="scenario-picker-label">
          {FIXTURE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="scenario-pill"
              aria-pressed={selected === id}
              onClick={() => onSelect(id)}
            >
              {LABELS[id]}
            </button>
          ))}
        </div>
      </div>
      <p style={{ fontSize: '0.85rem', color: '#555' }}>{DESCRIPTIONS[selected]}</p>
    </div>
  );
}
