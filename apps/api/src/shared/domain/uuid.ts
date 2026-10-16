import { DomainError } from './domain-error';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeUuid(value: string, field: string): string {
  const normalized = value.trim().toLowerCase();

  if (!UUID_PATTERN.test(normalized)) {
    throw new DomainError('SHARED.INVALID_UUID', `${field} deve ser um UUID valido.`, {
      field,
    });
  }

  return normalized;
}
