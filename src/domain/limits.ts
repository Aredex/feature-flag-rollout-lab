/** Hard limits enforced across the domain, mirrored in contracts/input.schema.json and in
 * 08-seguridad-privacidad.md / 06-modelo-datos.md. Kept in one place so validation, the engine
 * and the UI cannot silently drift apart. */
export const LIMITS = {
  /** Matches contracts/input.schema.json payload.maxProperties. */
  payloadMaxProperties: 200,
  /** Maximum synthetic population per simulation run. */
  maxPopulationSize: 5_000,
  minPopulationSize: 1,
  /** Maximum targeting rules per flag. */
  maxRules: 50,
  maxConditionsPerRule: 20,
  maxVariants: 20,
  /** Maximum string length accepted for any single attribute/description field. */
  maxStringLength: 500,
  /** Maximum nesting depth accepted for the payload (attributes must be flat: depth 1). */
  maxAttributeDepth: 1,
  /** Findings truncation, mirrored in output.schema.json (maxItems: 1000). */
  maxFindings: 1_000,
  /** Soft time budget (ms) for a single run before the UI must show progress/cancel affordance. */
  softTimeBudgetMs: 500,
} as const;
