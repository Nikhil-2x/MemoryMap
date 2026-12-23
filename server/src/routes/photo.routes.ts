import { Router, type RequestHandler } from 'express';
import type { Env } from '../config/env';
import * as controller from '../controllers/photo.controller';
import { receivePhoto } from '../middleware/upload';

export function photoRoutes(env: Env, uploadLimit: RequestHandler): Router {
  return Router()
    .post('/', uploadLimit, receivePhoto(env.MAX_UPLOAD_BYTES), controller.uploadPhoto(env))
    .get('/', controller.listPhotos)
    .get('/:id', controller.getPhoto)
    .patch('/:id', controller.updateDetails)
    .delete('/:id', controller.deletePhoto)
    .get('/:id/thumbnail', controller.sendImage('thumbnail'))
    .get('/:id/preview', controller.sendImage('preview'))
    .patch('/:id/metadata', controller.updateMetadata)
    .patch('/:id/favourite', controller.setFavourite);
}
