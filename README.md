# Feature Flag Rollout Lab

Define una regla de rollout de feature flag (targeting por atributos, porcentaje, cohortes),
evalúa `evaluate(flag, context)` de forma determinista y simula una población de usuarios
ficticios para ver la distribución real. 100% en el navegador — sin backend, sin cuentas, sin
datos reales por defecto.

**Demo en producción:** https://feature-flag-rollout-lab.<workers-subdomain>.workers.dev
(el dominio `feature-flag-rollout-lab.alexcuesta.dev` quedará activo cuando el orquestador del
portafolio adjunte el DNS).

> **Importante:** un feature flag —incluido su kill switch— es un mecanismo de **entrega y
> rollout**, no un control de autorización ni de seguridad. Esta demo lo deja explícito en la UI
> y en el código: nunca lo uses para proteger datos o restringir acceso.

## Problema

Porcentajes, cohortes, sticky assignment y kill switches pueden producir exposición desigual o
decisiones irreproducibles cuando no hay una regla determinista y evidencia exportable detrás de
cada asignación. Esta demo hace visible ese comportamiento: mismo usuario, misma variante, siempre.

## Demo (30/90 segundos)

1. **0–30s:** se abre con un fixture precargado (`checkout-redesign`, dos variantes, dos reglas
   de targeting). Pulsa **"Ejecutar escenario"** y observa el estado, el resumen y la distribución
   sobre 200 usuarios simulados.
2. **30–90s:** abre un hallazgo para ver su evidencia, cambia un parámetro (por ejemplo, apaga el
   kill switch en el editor guiado), vuelve a ejecutar y exporta el informe (JSON o Markdown) sin
   crear cuenta.

## Inicio local

```bash
pnpm install
pnpm dev          # http://localhost:5173
```

## Comandos

| Comando                        | Qué hace                                     |
| ------------------------------ | -------------------------------------------- |
| `pnpm dev`                     | servidor de desarrollo                       |
| `pnpm build`                   | build de producción (`tsc -b && vite build`) |
| `pnpm typecheck`               | TypeScript estricto, sin emitir              |
| `pnpm lint`                    | ESLint (typescript-eslint)                   |
| `pnpm format` / `format:check` | Prettier                                     |
| `pnpm test`                    | unit + contrato (Vitest + Testing Library)   |
| `pnpm test:e2e`                | recorrido E2E (Playwright + axe)             |

## Arquitectura

```
Visitante → React workbench → Web Worker (motor de dominio) → IndexedDB opcional / memoria
                                        ↑
                                  fixtures versionados
```

- **`src/domain`** — núcleo funcional puro: `evaluate(flag, context)`, `simulatePopulation`,
  hashing estable (FNV-1a), validación manual de contratos, errores tipados, fixtures. Sin
  dependencias de React; reutilizable en tests o un futuro CLI.
- **`src/worker`** — envuelve el motor en un Web Worker con cancelación cooperativa, para no
  bloquear el hilo principal en simulaciones grandes.
- **`src/ui`** — React: mesa de trabajo, editor guiado + JSON avanzado, resultado, "cómo
  funciona" y caso de estudio.
- **`src/storage`** — persistencia local opcional (IndexedDB), con borrado explícito.
- Sin backend propio. El único "servidor" en producción es un Cloudflare Worker que sirve los
  assets estáticos (`worker-entry.js`); no ejecuta lógica de negocio ni ve payloads del visitante.

Semántica de evaluación inspirada en [OpenFeature — Flag Evaluation
API](https://openfeature.dev/specification/sections/flag-evaluation/) (razones `DISABLED`,
`TARGETING_MATCH`, `SPLIT`, `DEFAULT`), implementada localmente — no es un provider certificado.

## Fixtures (`src/domain/fixtures.ts`)

| Fixture           | Qué demuestra                                                              |
| ----------------- | -------------------------------------------------------------------------- |
| `happy-path`      | flag válido, 200 usuarios simulados, sin advertencias                      |
| `invalid-input`   | varios paths inválidos a la vez (contrato)                                 |
| `boundary`        | población exactamente en el límite máximo soportado (5.000)                |
| `adversarial`     | intento de inyección + texto sobre el límite; se rechaza, nunca se ejecuta |
| `dependency-down` | adaptador real simulado caído → fallback a modo determinista               |

## Contratos

- [`contracts/input.schema.json`](./contracts/input.schema.json) y
  [`contracts/output.schema.json`](./contracts/output.schema.json) son la fuente de verdad.
- El validador de `src/domain/validation.ts` está escrito a mano (sin `ajv` en runtime, ver
  decisión de seguridad abajo). `tests/contract/schema-conformance.test.ts` usa `ajv` **solo en
  tests** para confirmar que el validador manual nunca diverge del schema publicado.

## Seguridad

- CSP restrictiva vía `public/_headers` (`script-src 'self'`, sin `unsafe-eval`, sin
  `unsafe-inline` en scripts, `frame-ancestors 'none'`), más `X-Content-Type-Options: nosniff`,
  `Referrer-Policy`, `X-Frame-Options: DENY`.
- **`ajv` nunca se usa en tiempo de ejecución.** `ajv.compile()` genera código con
  `new Function(...)`, incompatible con la CSP anterior y con el runtime de Cloudflare Workers.
  El validador de `contracts/*.schema.json` está escrito a mano en TypeScript.
- Ningún `innerHTML` con contenido del visitante; React escapa todo el texto por defecto.
- Límites de tamaño/profundidad/cantidad en toda la entrada (`src/domain/limits.ts`): población
  máxima, reglas máximas, longitud de texto, sin atributos anidados.
- Exportación (`src/domain/export.ts`) redacta campos sensibles por defecto y fuerza descarga
  (`download` del navegador; no hay respuesta HTTP de servidor propio que use
  `Content-Disposition`, porque todo el procesamiento es local).
- Nada se registra en consola de producción ni se envía a analítica con contenido del payload.
- Sin backend propio: no aplica rate limit de API, pero el Worker de assets no ejecuta lógica de
  negocio ni acepta entrada del visitante.

## Accesibilidad

HTML nativo + landmarks, foco visible, `aria-live` moderado en el panel de resultado, tabla de
distribución con equivalente textual (no solo color), `prefers-reduced-motion` respetado. Verificado
con axe automatizado (Playwright, cero violaciones críticas/serias en el flujo P0) y revisión manual
de teclado.

## Límites honestos

- Sin usuarios humanos reales de por medio: el sustituto de las "5 pruebas observadas" es el
  recorrido E2E automatizado (`tests/e2e/rollout-journey.spec.ts`), documentado como tal — no se
  afirma haber validado con personas.
- Población simulada sintética (hasta 5.000 usuarios ficticios); no procesa datos reales.
- El adaptador a un proveedor real es solo conceptual (fixture `dependency-down`); no hay
  integración externa activa.

## Decisiones (ADR resumido)

- **Sin VPS:** estático + Cloudflare Worker con assets, sin proceso encendido.
- **Núcleo funcional puro:** las reglas de dominio no dependen de React; mismas reglas en UI,
  tests y un eventual CLI.
- **Evidencia primero:** cada ejecución produce `runId`, `rulesVersion`, `scenarioId` y hallazgos
  exportables.
- **Sin cuentas en v1.**

## Repositorio y licencia

Código y contratos en este repositorio. Los documentos de especificación (`00`–`16-*.md`,
`contracts/`) documentan el proceso de decisión previo a la implementación.
