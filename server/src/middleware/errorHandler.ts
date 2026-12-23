import type { ApiErrorBody } from '@memorymap/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { AppError, notFound } from '../utils/errors';

export const apiNotFound: RequestHandler = () => {
  throw notFound('Endpoint');
};

function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    return error.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'FILE_TOO_LARGE', 'This file is larger than the upload limit')
      : new AppError(400, 'INVALID_UPLOAD', 'Send one image in the "photo" field');
  }
  // Errors from Express's body parser carry a client-error status.
  if (error instanceof Error && 'status' in error) {
    if (error.status === 413)
      return new AppError(413, 'BODY_TOO_LARGE', 'The request is too large');
    if (error.status === 400) return new AppError(400, 'INVALID_REQUEST', 'Malformed request');
  }
  return null;
}

/** The only place that writes error responses. Unknown errors reveal nothing. */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const known = toAppError(error);
  if (!known) {
    // The path only: queries and bodies may hold search text or locations.
    console.error(`Unhandled error on ${req.method} ${req.path}`, error);
  }
  const { status, code, message, details } =
    known ?? new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on the server');
  const body: ApiErrorBody = { code, message, ...(details && { details }) };
  res.status(status).json({ success: false, error: body });
};
