import {
  createMemorySchema,
  idParamsSchema,
  memoryQuerySchema,
  mergeMemoriesSchema,
  suggestionQuerySchema,
  updateMemorySchema,
} from '@memorymap/shared';
import type { Request } from 'express';
import * as memoryService from '../services/memory.service';
import type { Handler } from '../types/http';
import { respond } from '../utils/respond';
import { validate } from '../validators/validate';

const memoryId = (req: Request) => validate(idParamsSchema, req.params).id;

export const listMemories: Handler = async (req, res) => {
  const query = validate(memoryQuerySchema, req.query);
  respond(res, await memoryService.listMemories(res.locals.userId, query));
};

export const createMemory: Handler = async (req, res) => {
  const input = validate(createMemorySchema, req.body);
  respond(res, await memoryService.createMemory(res.locals.userId, input), 201);
};

export const getSuggestions: Handler = async (req, res) => {
  const options = validate(suggestionQuerySchema, req.query);
  respond(res, await memoryService.suggestMemories(res.locals.userId, options));
};

export const getMemory: Handler = async (req, res) => {
  respond(res, await memoryService.getMemory(res.locals.userId, memoryId(req)));
};

export const updateMemory: Handler = async (req, res) => {
  const input = validate(updateMemorySchema, req.body);
  respond(res, await memoryService.updateMemory(res.locals.userId, memoryId(req), input));
};

export const deleteMemory: Handler = async (req, res) => {
  await memoryService.deleteMemory(res.locals.userId, memoryId(req));
  respond(res, null);
};

export const mergeMemories: Handler = async (req, res) => {
  const input = validate(mergeMemoriesSchema, req.body);
  respond(res, await memoryService.mergeMemories(res.locals.userId, input));
};
