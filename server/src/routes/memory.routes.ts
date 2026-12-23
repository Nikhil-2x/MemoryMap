import { Router } from 'express';
import * as controller from '../controllers/memory.controller';

/** Fixed paths come before "/:id" so they are not read as identifiers. */
export const memoryRoutes = (): Router =>
  Router()
    .get('/', controller.listMemories)
    .post('/', controller.createMemory)
    .get('/suggestions', controller.getSuggestions)
    .post('/merge', controller.mergeMemories)
    .get('/:id', controller.getMemory)
    .patch('/:id', controller.updateMemory)
    .delete('/:id', controller.deleteMemory);
