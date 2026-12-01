import { BusinessLogicError } from '../errors/business-logic-error.js';

export function summarizeError(error: unknown): string {
  if (error instanceof BusinessLogicError) return error.code;
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number') return `HTTP ${status}`;
  if (error instanceof Error && error.name !== 'Error') return error.name;
  return 'unexpected error';
}
