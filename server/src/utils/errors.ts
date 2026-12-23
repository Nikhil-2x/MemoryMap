import type { ApiErrorBody } from '@memorymap/shared';

/** An expected failure that is safe to describe to the client. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: ApiErrorBody['details'],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const unauthorized = (message = 'Sign in to continue') =>
  new AppError(401, 'UNAUTHENTICATED', message);

/** Used for both missing and foreign records so ids cannot be probed. */
export const notFound = (what: string) => new AppError(404, 'NOT_FOUND', `${what} not found`);

/** MongoDB's unique index violation. */
export const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
