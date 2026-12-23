import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { PhotoModel } from '../../src/models/photo';
import { createTestImage } from '../images';
import {
  API,
  buildApp,
  GOA,
  MUMBAI,
  signUp,
  testEnv,
  upload,
  uploadImage,
  useDatabase,
} from './helpers';

useDatabase();
const app = buildApp();
const ids = (response: { body: { data: { photos: { id: string }[] } } }) =>
  response.body.data.photos.map((photo) => photo.id);

describe('uploading', () => {
  it('extracts metadata and stores sanitised previews', async () => {
    const agent = await signUp(app);
    const image = await createTestImage({
      takenAt: '2025:12:10 14:30:00',
      offset: '+05:30',
      gps: GOA,
      make: 'Demo',
    });
    const response = await upload(agent, image, {}, 'goa ☀ beach.jpg').expect(201);
    const { photo, gpsDiscarded } = response.body.data;
    expect(gpsDiscarded).toBe(false);
    expect(photo).toMatchObject({
      originalFilename: 'goa ☀ beach.jpg',
      capturedLocalDate: '2025-12-10',
      capturedLocalTime: '14:30:00',
      capturedAtUtc: '2025-12-10T09:00:00.000Z',
      dateSource: 'exif',
      locationSource: 'exif',
      cameraMake: 'Demo',
      width: 120,
      height: 80,
      originalSize: image.length,
    });
    expect(photo.coordinates.latitude).toBeCloseTo(GOA.latitude, 4);

    const stored = await PhotoModel.findById(photo.id).lean();
    expect(stored?.location?.coordinates[0]).toBeCloseTo(GOA.longitude, 4);

    for (const variant of ['preview', 'thumbnail']) {
      const file = await agent.get(`${API}/photos/${photo.id}/${variant}`).expect(200);
      expect(file.headers['content-type']).toBe('image/webp');
      expect(file.headers['cache-control']).toBe('private, no-cache');
      expect((await sharp(file.body).metadata()).exif).toBeUndefined();
      await agent
        .get(`${API}/photos/${photo.id}/${variant}`)
        .set('If-None-Match', String(file.headers.etag))
        .expect(304);
    }
  });

  it('marks a photograph without EXIF as undated and unlocated', async () => {
    const agent = await signUp(app);
    const photo = await uploadImage(agent, { format: 'png' });
    expect(photo).toMatchObject({
      capturedLocalDate: null,
      dateSource: 'missing',
      coordinates: null,
      locationSource: 'missing',
    });
    expect(photo.uploadedAt).toBeTruthy();
    expect(await PhotoModel.exists({ _id: photo.id, location: { $exists: true } })).toBeNull();
  });

  it('drops GPS when asked, for one upload or as a saved preference', async () => {
    const agent = await signUp(app);
    const once = await upload(agent, await createTestImage({ gps: GOA }), { retainGps: 'false' });
    expect(once.body.data).toMatchObject({ gpsDiscarded: true, photo: { coordinates: null } });
    await agent.patch(`${API}/auth/me`).send({ retainGps: false }).expect(200);
    const saved = await upload(agent, await createTestImage({ gps: MUMBAI }));
    expect(saved.body.data).toMatchObject({
      gpsDiscarded: true,
      photo: { locationSource: 'missing' },
    });
  });

  it('rejects unsupported, disguised, corrupt, oversized and missing files', async () => {
    const agent = await signUp(app);
    const jpeg = await createTestImage({ width: 400, height: 400 });
    const cases: [Buffer, number, string][] = [
      [await createTestImage({ format: 'gif' }), 415, 'UNSUPPORTED_MEDIA_TYPE'],
      [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 415, 'UNSUPPORTED_MEDIA_TYPE'],
      [Buffer.from('just text named photo.jpg'), 415, 'UNSUPPORTED_MEDIA_TYPE'],
      [jpeg.subarray(0, Math.floor(jpeg.length / 2)), 400, 'CORRUPT_IMAGE'],
      [Buffer.concat([jpeg.subarray(0, 4), Buffer.alloc(500, 1)]), 400, 'CORRUPT_IMAGE'],
      [Buffer.alloc(testEnv.MAX_UPLOAD_BYTES + 1, 1), 413, 'FILE_TOO_LARGE'],
    ];
    for (const [file, status, code] of cases) {
      const response = await upload(agent, file);
      expect([response.status, response.body.error.code]).toEqual([status, code]);
    }
    const empty = await agent.post(`${API}/photos`).field('retainGps', 'true').expect(400);
    expect(empty.body.error.code).toBe('FILE_REQUIRED');
    expect((await agent.get(`${API}/photos`)).body.data.pagination.total).toBe(0);
  });

  it('rejects images beyond the pixel limit without decoding them', async () => {
    const agent = await signUp(app);
    const huge = await createTestImage({ format: 'webp', width: 10_000, height: 5_001 });
    const response = await upload(agent, huge).expect(413);
    expect(response.body.error.code).toBe('IMAGE_DIMENSIONS_TOO_LARGE');
  });

  it('enforces the upload rate limit per account', async () => {
    const limited = buildApp({ auth: 10, uploads: 1, api: 100 });
    const [first, second] = [await signUp(limited), await signUp(limited)];
    await upload(first, await createTestImage()).expect(201);
    await upload(first, await createTestImage({ color: 'red' })).expect(429);
    await upload(second, await createTestImage()).expect(201);
  });
});

describe('duplicate detection', () => {
  it('refuses the same bytes again, whatever the file is called', async () => {
    const agent = await signUp(app);
    const image = await createTestImage();
    await upload(agent, image, {}, 'one.jpg').expect(201);
    const response = await upload(agent, image, {}, 'two.jpg').expect(409);
    expect(response.body.error.code).toBe('DUPLICATE_PHOTO');
  });

  it('stores exactly one photograph when identical uploads race', async () => {
    const agent = await signUp(app);
    const image = await createTestImage({ color: 'blue' });
    const responses = await Promise.all(Array.from({ length: 6 }, () => upload(agent, image)));
    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409, 409, 409, 409, 409,
    ]);
    expect((await agent.get(`${API}/photos`)).body.data.pagination.total).toBe(1);
  });

  it('lets different users keep identical files independently', async () => {
    const [first, second] = [await signUp(app), await signUp(app)];
    const mine = await uploadImage(first);
    const theirs = await uploadImage(second);
    await first.delete(`${API}/photos/${mine.id}`).expect(200);
    await second.get(`${API}/photos/${theirs.id}/thumbnail`).expect(200);
  });
});

describe('isolation between users', () => {
  it('hides every photograph endpoint from other accounts', async () => {
    const [owner, stranger] = [await signUp(app), await signUp(app)];
    const photo = await uploadImage(owner, { gps: GOA, takenAt: '2025:12:10 10:00:00' });
    const path = `${API}/photos/${photo.id}`;
    const attempts = [
      stranger.get(path),
      stranger.get(`${path}/thumbnail`),
      stranger.get(`${path}/preview`),
      stranger.patch(path).send({ title: 'Mine now' }),
      stranger.patch(`${path}/metadata`).send({ coordinates: null }),
      stranger.patch(`${path}/favourite`).send({ isFavourite: true }),
      stranger.delete(path),
    ];
    for (const response of await Promise.all(attempts)) expect(response.status).toBe(404);
    expect((await stranger.get(`${API}/photos`)).body.data.photos).toEqual([]);
    expect((await stranger.get(`${API}/map/photos`)).body.data.features).toEqual([]);
    expect((await stranger.get(`${API}/timeline`)).body.data.days).toEqual([]);
    expect((await owner.get(path)).body.data).toMatchObject({ title: '', isFavourite: false });
  });

  it('requires a session for image bytes', async () => {
    const agent = await signUp(app);
    const photo = await uploadImage(agent);
    await agent.post(`${API}/auth/logout`);
    await agent.get(`${API}/photos/${photo.id}/thumbnail`).expect(401);
  });
});

describe('editing and deleting', () => {
  it('corrects, labels and clears metadata, recording the source', async () => {
    const agent = await signUp(app);
    const photo = await uploadImage(agent, { takenAt: '2025:12:10 10:00:00', offset: '+05:30' });
    const patch = (body: object) => agent.patch(`${API}/photos/${photo.id}/metadata`).send(body);

    const moved = await patch({
      coordinates: { latitude: 0, longitude: 0 },
      locationLabel: 'Gulf of Guinea',
    });
    expect(moved.body.data).toMatchObject({
      coordinates: { latitude: 0, longitude: 0 },
      locationSource: 'manual',
      locationLabel: 'Gulf of Guinea',
      dateSource: 'exif',
    });

    const redated = await patch({ capture: { date: '2024-01-05' } });
    expect(redated.body.data).toMatchObject({
      capturedLocalDate: '2024-01-05',
      capturedLocalTime: null,
      captureTimezoneOffset: null,
      capturedAtUtc: null,
      dateSource: 'manual',
    });

    const cleared = await patch({ capture: null, coordinates: null, locationLabel: null });
    expect(cleared.body.data).toMatchObject({
      capturedLocalDate: null,
      dateSource: 'missing',
      coordinates: null,
      locationSource: 'missing',
      locationLabel: null,
    });
    await patch({ coordinates: { latitude: 95, longitude: 0 } }).expect(400);
    await patch({ capture: { date: '2024-02-31' } }).expect(400);
    await patch({}).expect(400);
  });

  it('edits the title, notes and favourite state', async () => {
    const agent = await signUp(app);
    const photo = await uploadImage(agent);
    await agent
      .patch(`${API}/photos/${photo.id}`)
      .send({ title: 'Sunset', notes: 'Warm' })
      .expect(200);
    const response = await agent
      .patch(`${API}/photos/${photo.id}/favourite`)
      .send({ isFavourite: true });
    expect(response.body.data).toMatchObject({ title: 'Sunset', notes: 'Warm', isFavourite: true });
  });

  it('deletes a photograph and its images', async () => {
    const agent = await signUp(app);
    const photo = await uploadImage(agent);
    await agent.delete(`${API}/photos/${photo.id}`).expect(200);
    await agent.get(`${API}/photos/${photo.id}`).expect(404);
    await agent.get(`${API}/photos/${photo.id}/preview`).expect(404);
    await agent.delete(`${API}/photos/${photo.id}`).expect(404);
    await agent.get(`${API}/photos/not-an-id`).expect(400);
  });
});

describe('gallery, map and timeline queries', () => {
  it('filters, searches, sorts and paginates', async () => {
    const agent = await signUp(app);
    const goa = await uploadImage(
      agent,
      { gps: GOA, takenAt: '2025:12:10 10:00:00' },
      'goa (1).jpg',
    );
    const mumbai = await uploadImage(
      agent,
      { gps: MUMBAI, takenAt: '2025:12:18 10:00:00' },
      'mumbai.jpg',
    );
    const noGps = await uploadImage(agent, { takenAt: '2024:05:01 10:00:00' }, 'plain.jpg');
    const nothing = await uploadImage(agent, { color: 'black' }, 'bare.jpg');
    const list = (query: string) => agent.get(`${API}/photos?${query}`);

    expect(ids(await list(''))).toEqual([mumbai.id, goa.id, noGps.id, nothing.id]);
    // Special characters are matched literally, not as a pattern.
    expect(ids(await list('q=GOA%20(1)'))).toEqual([goa.id]);
    expect(ids(await list('q=.*'))).toEqual([]);
    expect(ids(await list('from=2025-12-01&to=2025-12-10'))).toEqual([goa.id]);
    expect(ids(await list('located=no'))).toEqual([noGps.id, nothing.id]);
    expect(ids(await list('dated=no'))).toEqual([nothing.id]);
    expect(ids(await list('review=any'))).toEqual([noGps.id, nothing.id]);
    expect(ids(await list('review=both'))).toEqual([nothing.id]);
    expect(ids(await list('q=goa&review=any'))).toEqual([]);

    const page = await list('limit=3&page=2');
    expect(ids(page)).toEqual([nothing.id]);
    expect(page.body.data.pagination).toEqual({ page: 2, limit: 3, total: 4, pages: 2 });
    expect(JSON.stringify(page.body)).not.toMatch(/previewData|thumbnailData|fileHash/);

    for (const bad of ['limit=500', 'page=0', 'from=2025-12-10&to=2025-12-01', 'memoryId=xyz']) {
      await list(bad).expect(400);
    }
  });

  it('returns located photographs as GeoJSON in longitude, latitude order', async () => {
    const agent = await signUp(app);
    const photo = await uploadImage(agent, { gps: GOA, takenAt: '2025:12:10 10:00:00' });
    await uploadImage(agent, { color: 'red' });
    const { data } = (await agent.get(`${API}/map/photos`).expect(200)).body;
    expect(data).toMatchObject({ type: 'FeatureCollection', truncated: false });
    expect(data.features).toHaveLength(1);
    expect(data.features[0].properties.id).toBe(photo.id);
    expect(data.features[0].geometry.coordinates[0]).toBeCloseTo(GOA.longitude, 4);
    expect(data.features[0].geometry.coordinates[1]).toBeCloseTo(GOA.latitude, 4);
    const outside = await agent.get(`${API}/map/photos?from=2026-01-01`);
    expect(outside.body.data.features).toEqual([]);
  });

  it('groups the timeline by day and counts days that span pages', async () => {
    const agent = await signUp(app);
    for (const time of ['09', '12', '15'])
      await uploadImage(agent, { takenAt: `2025:12:10 ${time}:00:00` });
    await uploadImage(agent, { takenAt: '2024:03:01 10:00:00' });
    await uploadImage(agent, { color: 'red' });

    const first = (await agent.get(`${API}/timeline?limit=2`).expect(200)).body.data;
    expect(first.days).toHaveLength(1);
    expect(first.days[0]).toMatchObject({ date: '2025-12-10', count: 3 });
    expect(first.days[0].photos).toHaveLength(2);
    expect(first.undatedCount).toBe(1);
    expect(first.index).toEqual([
      { year: '2025', count: 3, months: [{ month: '2025-12', count: 3 }] },
      { year: '2024', count: 1, months: [{ month: '2024-03', count: 1 }] },
    ]);
    const oldest = (await agent.get(`${API}/timeline?sort=oldest`)).body.data;
    expect(oldest.days.map((day: { date: string }) => day.date)).toEqual([
      '2024-03-01',
      '2025-12-10',
    ]);
  });
});
