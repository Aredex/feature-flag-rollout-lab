export function HowItWorks() {
  return (
    <section className="section" aria-labelledby="how-it-works-heading">
      <h2 id="how-it-works-heading">Cómo funciona</h2>
      <div className="definition-grid">
        <div className="definition-card">
          <h3>Contrato</h3>
          <p>
            Toda ejecución entra por una envoltura tipada (<code>contracts/input.schema.json</code>)
            y sale por otra (<code>contracts/output.schema.json</code>). La validación se escribe a
            mano en TypeScript — no se usa <code>ajv</code> en tiempo de ejecución porque generar
            validadores con <code>new Function()</code> requeriría relajar la
            Content-Security-Policy con <code>unsafe-eval</code>, algo que este proyecto no hace.
          </p>
        </div>
        <div className="definition-card">
          <h3>Determinismo</h3>
          <p>
            <code>evaluate(flag, context)</code> usa un hash estable (FNV-1a) sobre
            <code>flag.key + targetingKey</code> (y sobre cada regla) para decidir el bucket de cada
            usuario. El mismo flag y el mismo usuario producen siempre la misma asignación: eso es
            la
            <em> asignación pegajosa (sticky assignment)</em> del rollout.
          </p>
        </div>
        <div className="definition-card">
          <h3>Arquitectura</h3>
          <p>
            React coordina la interacción; las reglas del dominio son funciones puras en{' '}
            <code>src/domain</code>, sin dependencias de UI. La simulación de población corre en un
            Web Worker para no bloquear el hilo principal y admite cancelación cooperativa. No hay
            backend propio: todo corre en tu navegador.
          </p>
        </div>
        <div className="definition-card">
          <h3>Límites</h3>
          <ul>
            <li>Población simulada: hasta 5.000 usuarios sintéticos por ejecución.</li>
            <li>Hasta 50 reglas de targeting y 20 variantes por flag.</li>
            <li>Atributos planos (sin anidar), máximo 500 caracteres por texto.</li>
            <li>Hasta 1.000 hallazgos por ejecución; el resto se trunca de forma explícita.</li>
          </ul>
        </div>
      </div>
      <div className="callout-warning" role="note">
        <strong>Importante:</strong> un feature flag —incluyendo su kill switch— es un mecanismo de{' '}
        <em>entrega y rollout</em>, no un control de autorización ni de seguridad. Nunca lo uses
        para proteger datos o restringir acceso: eso debe resolverlo tu capa de
        autenticación/autorización real.
      </div>
    </section>
  );
}
