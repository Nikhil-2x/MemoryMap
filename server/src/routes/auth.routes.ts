import { Router, type RequestHandler } from 'express';
import type { Env } from '../config/env';
import { authController } from '../controllers/auth.controller';

export function authRoutes(env: Env, protect: RequestHandler, limit: RequestHandler): Router {
  const controller = authController(env);
  return Router()
    .post('/register', limit, controller.register)
    .post('/login', limit, controller.login)
    .post('/logout', controller.logout)
    .get('/me', protect, controller.me)
    .patch('/me', protect, controller.updateMe);
}
