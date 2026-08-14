import type { FeatureFlag } from '../domain/types';

/** Best-effort structural shape of the editable envelope, used only to drive the structured
 * editor's form controls. The engine re-validates everything from scratch via
 * validation.ts regardless of what this module accepts — this is a UI convenience only,
 * never a trust boundary. */
export interface EditableEnvelope {
  schemaVersion: '1.0.0';
  scenarioId: string;
  options: { deterministic: boolean };
  payload: {
    flag: FeatureFlag;
    populationSize: number;
    [key: string]: unknown;
  };
}

export function tryParseEditableEnvelope(text: string): EditableEnvelope | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'payload' in parsed &&
      typeof (parsed as { payload?: unknown }).payload === 'object' &&
      (parsed as { payload?: { flag?: unknown } }).payload !== null &&
      typeof (parsed as { payload: { flag?: unknown } }).payload.flag === 'object'
    ) {
      return parsed as EditableEnvelope;
    }
    return null;
  } catch {
    return null;
  }
}

export function serializeEnvelope(envelope: EditableEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}
