import { Router } from 'express';
import { isDatabaseReady } from '../config/database';
import type { Env } from '../config/env';
import { overview } from '../controllers/analytics.controller';
import { getMapPhotos, getTimeline } from '../controllers/photo.controller';
import { rejectCrossSite, requireAuth } from '../middleware/auth';
import { apiNotFound } from '../middleware/errorHandler';
import { apiLimiter, authLimiter, uploadLimiter, type RateLimits } from '../middleware/rateLimit';
import { AppError } from '../utils/errors';
import { respond } from '../utils/respond';
import { authRoutes } from './auth.routes';
import { memoryRoutes } from './memory.routes';
import { photoRoutes } from './photo.routes';

export function apiRoutes(env: Env, limits: RateLimits): Router {
  const protect = requireAuth(env);
  const router = Router();

  router.get('/health', (_req, res) => {
    if (!isDatabaseReady()) {
      throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is not connected');
    }
    respond(res, { status: 'ok', database: 'connected' });
  });

  router.use(apiLimiter(limits.api), rejectCrossSite(env));
  router.use('/auth', authRoutes(env, protect, authLimiter(limits.auth)));

  // Everything below requires a session.
  router.use(protect);
  router.use('/photos', photoRoutes(env, uploadLimiter(limits.uploads)));
  router.use('/memories', memoryRoutes());
  router.get('/map/photos', getMapPhotos);
  router.get('/timeline', getTimeline);
  router.get('/analytics/overview', overview);
  router.use(apiNotFound);
  return router;
}
