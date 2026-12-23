import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { UserModel } from '../../src/models/user';
import { API, buildApp, signUp, testEnv, useDatabase } from './helpers';

useDatabase();
const app = buildApp();
const account = { name: 'Asha', email: 'Asha@Example.com', password: 'correct-horse-1' };

describe('registration and sign-in', () => {
  it('registers, normalises the email and starts an HTTP-only session', async () => {
    const response = await request(app).post(`${API}/auth/register`).send(account).expect(201);
    expect(response.body.data.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(JSON.stringify(response.body)).not.toMatch(/password/i);
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    const stored = await UserModel.findOne({ email: 'asha@example.com' }).select('+passwordHash');
    expect(stored?.passwordHash).toMatch(/^\$2b\$12\$/);
  });

  it('refuses a second account whose email differs only in case', async () => {
    const response = await request(app)
      .post(`${API}/auth/register`)
      .send({ ...account, email: 'ASHA@example.com' })
      .expect(409);
    expect(response.body).toMatchObject({ success: false, error: { code: 'EMAIL_IN_USE' } });
  });

  it('creates one account when identical registrations race', async () => {
    const body = { ...account, email: 'race@example.com' };
    const responses = await Promise.all(
      [1, 2, 3].map(() => request(app).post(`${API}/auth/register`).send(body)),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409, 409]);
  });

  it('signs in, returns the current user and signs out', async () => {
    const agent = request.agent(app);
    await agent.post(`${API}/auth/login`).send(account).expect(200);
    const me = await agent.get(`${API}/auth/me`).expect(200);
    expect(me.body.data.user.email).toBe('asha@example.com');
    await agent.post(`${API}/auth/logout`).expect(200);
    await agent.get(`${API}/auth/me`).expect(401);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await request(app)
      .post(`${API}/auth/login`)
      .send({ ...account, password: 'wrong-password-1' });
    const unknown = await request(app)
      .post(`${API}/auth/login`)
      .send({ ...account, email: 'nobody@example.com' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it.each([
    [{ ...account, email: 'not-an-email' }, 'email'],
    [{ ...account, password: 'short1' }, 'password'],
    [{ ...account, password: 'only-letters' }, 'password'],
    [{ ...account, password: `1${'a'.repeat(80)}` }, 'password'],
    [{ email: account.email, password: account.password }, 'name'],
    [{ ...account, email: { $gt: '' } }, 'email'],
  ])('rejects invalid registration %#', async (body, path) => {
    const response = await request(app).post(`${API}/auth/register`).send(body).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details[0].path).toBe(path);
  });
});

describe('session protection', () => {
  it.each([
    '/photos',
    '/map/photos',
    '/timeline',
    '/memories',
    '/memories/suggestions',
    '/analytics/overview',
    '/auth/me',
  ])('requires a session for %s', async (path) => {
    const response = await request(app).get(`${API}${path}`).expect(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects expired, forged and unsigned tokens', async () => {
    const subject = '507f1f77bcf86cd799439011';
    const tokens = [
      jwt.sign({}, testEnv.JWT_SECRET, { subject, expiresIn: -10 }),
      jwt.sign({}, 'a-different-secret', { subject }),
      jwt.sign({}, '', { subject, algorithm: 'none' }),
    ];
    for (const token of tokens) {
      await request(app)
        .get(`${API}/photos`)
        .set('Cookie', `memorymap_session=${token}`)
        .expect(401);
    }
  });

  it('blocks state-changing requests from other origins', async () => {
    const agent = await signUp(app);
    const send = (origin: string) =>
      agent.patch(`${API}/auth/me`).set('Origin', origin).send({ retainGps: false });
    const blocked = await send('https://evil.example');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CROSS_SITE_REQUEST');
    await send('null').expect(403);
    await send(testEnv.APP_ORIGIN).expect(200);
  });

  it('limits repeated failed sign-ins', async () => {
    const limited = buildApp({ auth: 2, uploads: 10, api: 100 });
    const attempt = () =>
      request(limited)
        .post(`${API}/auth/login`)
        .send({ ...account, password: 'nope' });
    await attempt().expect(401);
    await attempt().expect(401);
    const response = await attempt().expect(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('service basics', () => {
  it('reports health without a session', async () => {
    const response = await request(app).get(`${API}/health`).expect(200);
    expect(response.body.data).toEqual({ status: 'ok', database: 'connected' });
  });

  it('answers malformed JSON and unknown endpoints consistently', async () => {
    const malformed = await request(app)
      .post(`${API}/auth/login`)
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
    expect(malformed.body.error.code).toBe('INVALID_REQUEST');
    const agent = await signUp(app);
    const unknown = await agent.get(`${API}/nothing-here`).expect(404);
    expect(unknown.body.success).toBe(false);
  });
});
