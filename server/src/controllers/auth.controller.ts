import { loginSchema, preferencesSchema, registerSchema, type UserDto } from '@memorymap/shared';
import type { RequestHandler, Response } from 'express';
import type { Env } from '../config/env';
import { SESSION_COOKIE, sessionCookieOptions } from '../middleware/auth';
import * as authService from '../services/auth.service';
import type { Handler } from '../types/http';
import { respond } from '../utils/respond';
import { validate } from '../validators/validate';

export function authController(env: Env) {
  const startSession = (res: Response, user: UserDto) => {
    const token = authService.signSession(user.id, env.JWT_SECRET, env.SESSION_DAYS);
    res.cookie(SESSION_COOKIE, token, {
      ...sessionCookieOptions(env),
      maxAge: env.SESSION_DAYS * 86_400_000,
    });
  };

  const register: Handler = async (req, res) => {
    const user = await authService.registerUser(validate(registerSchema, req.body));
    startSession(res, user);
    respond(res, { user }, 201);
  };

  const login: Handler = async (req, res) => {
    const user = await authService.loginUser(validate(loginSchema, req.body));
    startSession(res, user);
    respond(res, { user });
  };

  const logout: RequestHandler = (_req, res) => {
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions(env));
    respond(res, null);
  };

  const me: Handler = async (_req, res) => {
    respond(res, { user: await authService.getUser(res.locals.userId) });
  };

  const updateMe: Handler = async (req, res) => {
    const { retainGps } = validate(preferencesSchema, req.body);
    respond(res, { user: await authService.updatePreferences(res.locals.userId, retainGps) });
  };

  return { register, login, logout, me, updateMe };
}
