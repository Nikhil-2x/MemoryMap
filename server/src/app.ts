import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { API_PREFIX } from '@memorymap/shared';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { DEFAULT_RATE_LIMITS, type RateLimits } from './middleware/rateLimit';
import { apiRoutes } from './routes';

interface AppOptions {
  rateLimits?: RateLimits;
  /** Built frontend to serve from the same origin, when present. */
  clientDir?: string;
}

export function createApp(env: Env, options: AppOptions = {}): Express {
  const app = express();
  const mapOrigin = new URL(env.VITE_MAP_STYLE_URL).origin;
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          // MapLibre positions markers with inline styles.
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', mapOrigin],
          connectSrc: ["'self'", mapOrigin],
          workerSrc: ["'self'", 'blob:'],
          upgradeInsecureRequests: env.APP_ORIGIN.startsWith('https://') ? [] : null,
        },
      },
      // Map tiles are told our origin at most, never a path containing an id.
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(API_PREFIX, apiRoutes(env, options.rateLimits ?? DEFAULT_RATE_LIMITS));

  const { clientDir } = options;
  if (clientDir && existsSync(join(clientDir, 'index.html'))) {
    app.use(
      '/assets',
      express.static(join(clientDir, 'assets'), { immutable: true, maxAge: '1y' }),
    );
    app.use(express.static(clientDir));
    // Client-side routes all load the same page.
    app.get('/{*path}', (_req, res) => {
      res.sendFile('index.html', { root: clientDir });
    });
  }

  app.use(errorHandler);
  return app;
}
