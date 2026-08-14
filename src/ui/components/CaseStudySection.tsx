export function CaseStudySection() {
  return (
    <section className="section" aria-labelledby="case-study-heading">
      <h2 id="case-study-heading">Caso de estudio</h2>
      <div className="definition-grid">
        <div className="definition-card">
          <h3>Problema</h3>
          <p>
            Porcentajes, cohortes, sticky assignment y kill switches pueden producir exposición
            desigual o decisiones irreproducibles cuando no hay una regla determinista y evidencia
            exportable detrás.
          </p>
        </div>
        <div className="definition-card">
          <h3>Decisión</h3>
          <p>
            Aplicación 100% estática: TypeScript en el navegador, simulación pesada en Web Worker,
            persistencia local opcional (IndexedDB) y ningún backend propio. Semántica inspirada en
            OpenFeature (razones DISABLED / TARGETING_MATCH / SPLIT / DEFAULT).
          </p>
        </div>
        <div className="definition-card">
          <h3>Prueba</h3>
          <p>
            Suite de contrato (verifica que el validador manual no diverge de los JSON Schema
            publicados), pruebas unitarias de dominio (hash estable, reglas, límites) y un recorrido
            E2E con Playwright que sustituye a las "5 pruebas observadas" — ver README para el
            resultado real.
          </p>
        </div>
        <div className="definition-card">
          <h3>Repositorio</h3>
          <p>
            Código, contratos y decisiones en{' '}
            <a
              href="https://github.com/Aredex/feature-flag-rollout-lab"
              target="_blank"
              rel="noreferrer"
            >
              github.com/Aredex/feature-flag-rollout-lab
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
