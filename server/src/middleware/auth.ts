import type { RequestHandler } from 'express';
import type { Env } from '../config/env';
import { verifySession } from '../services/auth.service';
import { AppError, unauthorized } from '../utils/errors';

export const SESSION_COOKIE = 'memorymap_session';

export const sessionCookieOptions = (env: Env) => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  // Follows the public URL, so a local production run over http still works.
  secure: env.APP_ORIGIN.startsWith('https://'),
  path: '/',
});

export const requireAuth =
  (env: Env): RequestHandler =>
  (req, res, next) => {
    const cookies = req.cookies as Record<string, unknown>;
    const userId = verifySession(cookies[SESSION_COOKIE], env.JWT_SECRET);
    if (!userId) throw unauthorized();
    res.locals.userId = userId;
    next();
  };

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Second layer against cross-site request forgery, behind the SameSite cookie.
 * Browsers attach Origin to every state-changing request.
 */
export const rejectCrossSite =
  (env: Env): RequestHandler =>
  (req, _res, next) => {
    const origin = req.get('origin');
    const sameHost = URL.canParse(origin ?? '') && new URL(origin ?? '').host === req.get('host');
    const crossSite = origin
      ? origin !== new URL(env.APP_ORIGIN).origin && !sameHost
      : req.get('sec-fetch-site') === 'cross-site';
    if (!SAFE_METHODS.has(req.method) && crossSite) {
      throw new AppError(403, 'CROSS_SITE_REQUEST', 'Cross-site requests are not allowed');
    }
    next();
  };
