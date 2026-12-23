import type * as z from 'zod';
import { AppError } from '../utils/errors';

/** Parses untrusted input. The controller receives typed, normalised values. */
export function validate<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const details = result.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
  throw new AppError(400, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid request', details);
}
