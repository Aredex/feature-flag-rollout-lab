import type { DomainErrorCode, ValidationIssue } from './types';

/** Typed domain error mapped 1:1 to the error table in 07-contratos-interfaces.md. */
export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly issues: ValidationIssue[];

  constructor(code: DomainErrorCode, message: string, issues: ValidationIssue[] = []) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.issues = issues;
  }
}

export function inputInvalid(issues: ValidationIssue[]): DomainError {
  return new DomainError(
    'INPUT_INVALID',
    'La entrada no cumple el contrato. Revisa los campos señalados; tus datos no se enviaron a ningún servidor.',
    issues,
  );
}

export function limitExceeded(message: string): DomainError {
  return new DomainError('LIMIT_EXCEEDED', message);
}

export function runCancelled(): DomainError {
  return new DomainError(
    'RUN_CANCELLED',
    'La ejecución fue cancelada. Puedes reiniciarla cuando quieras.',
  );
}

export function dependencyUnavailable(message: string): DomainError {
  return new DomainError('DEPENDENCY_UNAVAILABLE', message);
}

export function internalError(correlationId: string): DomainError {
  return new DomainError(
    'INTERNAL_ERROR',
    `Fallo no clasificado. ID de correlación: ${correlationId}. No se registró ningún dato de la entrada.`,
  );
}
