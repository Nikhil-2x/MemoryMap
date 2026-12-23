import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_MAX_UPLOAD_BYTES } from '@memorymap/shared';
import * as z from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65_535).default(5050),
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters; see .env.example'),
  SESSION_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  APP_ORIGIN: z.url().default('http://localhost:5173'),
  MAX_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(25 * 1024 * 1024)
    .default(DEFAULT_MAX_UPLOAD_BYTES),
  MAX_PHOTOS_PER_USER: z.coerce.number().int().min(1).default(2000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  VITE_MAP_STYLE_URL: z.url().default('https://tiles.openfreemap.org/styles/positron'),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
  );
  throw new Error(`Invalid environment configuration:\n${problems.join('\n')}`);
}

/** Loads the repository's .env file, whether started from the root or from server/. */
export function loadEnv(): Env {
  const file = [resolve('.env'), resolve('../.env')].find(existsSync);
  if (file) process.loadEnvFile(file);
  return parseEnv(process.env);
}
