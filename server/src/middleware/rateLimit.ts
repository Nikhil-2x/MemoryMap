import type { Response } from 'express';
import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const reply = (message: string) => ({
  success: false,
  error: { code: 'RATE_LIMITED', message },
});

export interface RateLimits {
  auth: number;
  uploads: number;
  api: number;
}
export const DEFAULT_RATE_LIMITS: RateLimits = { auth: 20, uploads: 150, api: 3000 };

/** Failed sign-ins and registrations per IP address. Successful requests are free. */
export const authLimiter = (limit: number): RateLimitRequestHandler =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: reply('Too many attempts. Try again in 15 minutes.'),
  });

export const apiLimiter = (limit: number): RateLimitRequestHandler =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: reply('Too many requests. Try again shortly.'),
  });

/** Uploads per account, so changing networks does not reset the count. */
export const uploadLimiter = (limit: number): RateLimitRequestHandler =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    keyGenerator: (_req, res: Response) => String(res.locals.userId),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: reply('Upload limit reached. Try again in 15 minutes.'),
  });
