import { createHash } from 'node:crypto';
import { AppError } from '../utils/errors';

/** SHA-256 of the original upload bytes, as lowercase hex. */
export const fingerprint = (bytes: Buffer): string =>
  createHash('sha256').update(bytes).digest('hex');

export const duplicatePhotoError = () =>
  new AppError(409, 'DUPLICATE_PHOTO', 'This exact file is already in your collection');
