import {
  favouriteSchema,
  idParamsSchema,
  mapQuerySchema,
  photoDetailsSchema,
  photoMetadataSchema,
  photoQuerySchema,
  timelineQuerySchema,
  uploadFieldsSchema,
} from '@memorymap/shared';
import type { Request } from 'express';
import type { Env } from '../config/env';
import { getUser } from '../services/auth.service';
import * as photoService from '../services/photo.service';
import type { Handler } from '../types/http';
import { AppError } from '../utils/errors';
import { respond } from '../utils/respond';
import { validate } from '../validators/validate';

const photoId = (req: Request) => validate(idParamsSchema, req.params).id;

export const uploadPhoto =
  (env: Env): Handler =>
  async (req, res) => {
    if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Choose a photograph to upload');
    const { userId } = res.locals;
    const { retainGps } = validate(uploadFieldsSchema, req.body);
    const result = await photoService.uploadPhoto({
      ownerId: userId,
      filename: req.file.originalname,
      bytes: req.file.buffer,
      // An explicit choice for this upload wins over the saved preference.
      retainGps: retainGps ?? (await getUser(userId)).retainGps,
      maxPhotos: env.MAX_PHOTOS_PER_USER,
    });
    respond(res, result, 201);
  };

export const listPhotos: Handler = async (req, res) => {
  respond(
    res,
    await photoService.listPhotos(res.locals.userId, validate(photoQuerySchema, req.query)),
  );
};

export const getPhoto: Handler = async (req, res) => {
  respond(res, await photoService.getPhoto(res.locals.userId, photoId(req)));
};

export const updateDetails: Handler = async (req, res) => {
  const input = validate(photoDetailsSchema, req.body);
  respond(res, await photoService.updateDetails(res.locals.userId, photoId(req), input));
};

export const updateMetadata: Handler = async (req, res) => {
  const input = validate(photoMetadataSchema, req.body);
  respond(res, await photoService.updateMetadata(res.locals.userId, photoId(req), input));
};

export const setFavourite: Handler = async (req, res) => {
  const { isFavourite } = validate(favouriteSchema, req.body);
  respond(res, await photoService.setFavourite(res.locals.userId, photoId(req), isFavourite));
};

export const deletePhoto: Handler = async (req, res) => {
  await photoService.deletePhoto(res.locals.userId, photoId(req));
  respond(res, null);
};

export const sendImage =
  (variant: 'preview' | 'thumbnail'): Handler =>
  async (req, res) => {
    const image = await photoService.getImage(
      res.locals.userId,
      photoId(req),
      variant,
      req.get('if-none-match'),
    );
    // no-cache means "revalidate first": after signing out, cached copies are unusable.
    res.set({ 'Cache-Control': 'private, no-cache', ETag: image.etag, Vary: 'Cookie' });
    if (image.data) res.type(image.mimeType).send(image.data);
    else res.status(304).end();
  };

export const getMapPhotos: Handler = async (req, res) => {
  respond(
    res,
    await photoService.getMapPhotos(res.locals.userId, validate(mapQuerySchema, req.query)),
  );
};

export const getTimeline: Handler = async (req, res) => {
  respond(
    res,
    await photoService.getTimeline(res.locals.userId, validate(timelineQuerySchema, req.query)),
  );
};
