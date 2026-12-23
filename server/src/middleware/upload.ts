import type { RequestHandler } from 'express';
import multer from 'multer';

/** One image in memory per request. It is discarded once previews are made. */
export const receivePhoto = (maxBytes: number): RequestHandler =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 5, fieldSize: 1024, parts: 6 },
    defParamCharset: 'utf8',
  }).single('photo');
