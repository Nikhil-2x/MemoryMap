import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, expect, inject } from 'vitest';
import { createApp } from '../../src/app';
import { connectDatabase, disconnectDatabase } from '../../src/config/database';
import { parseEnv } from '../../src/config/env';
import type { RateLimits } from '../../src/middleware/rateLimit';
import { createTestImage, type TestImageOptions } from '../images';

export const API = '/api/v1';
export const testEnv = parseEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1/unused',
  JWT_SECRET: 'test-only-secret-that-is-long-enough',
  MAX_UPLOAD_BYTES: '200000',
  MAX_PHOTOS_PER_USER: '50',
});

export const buildApp = (rateLimits: RateLimits = { auth: 1000, uploads: 1000, api: 10_000 }) =>
  createApp(testEnv, { rateLimits });

/** Gives each test file its own database, so files can run in parallel. */
export function useDatabase(): void {
  beforeAll(async () => {
    const uri = new URL(inject('mongoUri'));
    uri.pathname = `/memorymap-test-${randomUUID()}`;
    await connectDatabase(uri.toString());
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });
}

export type Agent = ReturnType<typeof request.agent>;

export async function signUp(app = buildApp(), name = 'Asha'): Promise<Agent> {
  const agent = request.agent(app);
  await agent
    .post(`${API}/auth/register`)
    .send({ name, email: `${randomUUID()}@example.com`, password: 'correct-horse-1' })
    .expect(201);
  return agent;
}

export const upload = (
  agent: Agent,
  image: Buffer,
  fields: Record<string, string> = {},
  filename = 'photo.jpg',
) => agent.post(`${API}/photos`).field(fields).attach('photo', image, filename);

export async function uploadImage(agent: Agent, options: TestImageOptions = {}, filename?: string) {
  const response = await upload(agent, await createTestImage(options), {}, filename);
  expect(response.status).toBe(201);
  return response.body.data.photo;
}

export const GOA = { latitude: 15.2993, longitude: 74.124 };
export const MUMBAI = { latitude: 19.076, longitude: 72.8777 };
