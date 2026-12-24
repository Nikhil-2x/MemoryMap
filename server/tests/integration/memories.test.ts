import { describe, expect, it, vi } from 'vitest';
import { PhotoModel } from '../../src/models/photo';
import {
  API,
  buildApp,
  GOA,
  MUMBAI,
  signUp,
  uploadImage,
  useDatabase,
  type Agent,
} from './helpers';

useDatabase();
const app = buildApp();
const create = (agent: Agent, body: object) => agent.post(`${API}/memories`).send(body);

/** Two trips, as in the specification's example. */
async function uploadTrips(agent: Agent) {
  const goa = [
    await uploadImage(agent, { gps: GOA, takenAt: '2025:12:10 10:00:00' }),
    await uploadImage(agent, { gps: GOA, takenAt: '2025:12:12 10:00:00' }),
  ];
  const mumbai = [
    await uploadImage(agent, { gps: MUMBAI, takenAt: '2025:12:18 10:00:00' }),
    await uploadImage(agent, { gps: MUMBAI, takenAt: '2025:12:19 10:00:00' }),
  ];
  return { goa: goa.map((photo) => photo.id), mumbai: mumbai.map((photo) => photo.id) };
}

describe('suggestions', () => {
  it('suggests each trip, and stops once it has been accepted', async () => {
    const agent = await signUp(app);
    const { goa, mumbai } = await uploadTrips(agent);
    const suggest = async () =>
      (await agent.get(`${API}/memories/suggestions`).expect(200)).body.data;

    const before = await suggest();
    expect(before.suggestions.map((item: { photoIds: string[] }) => item.photoIds)).toEqual([
      mumbai,
      goa,
    ]);

    const accepted = await create(agent, {
      title: 'Goa',
      photoIds: goa,
      creationSource: 'suggestion',
    }).expect(201);
    expect(accepted.body.data).toMatchObject({
      title: 'Goa',
      photoCount: 2,
      startDate: '2025-12-10',
      endDate: '2025-12-12',
      coverPhotoId: goa[0],
      creationSource: 'suggestion',
    });

    const after = await suggest();
    expect(after.suggestions).toHaveLength(1);
    const saved = await agent.get(`${API}/memories/${accepted.body.data.id}`);
    expect(saved.body.data).toEqual(accepted.body.data);
  });

  it('reports single photographs as ungrouped and validates thresholds', async () => {
    const agent = await signUp(app);
    await uploadImage(agent, { gps: GOA, takenAt: '2025:12:10 10:00:00' });
    const response = await agent.get(`${API}/memories/suggestions`);
    expect(response.body.data).toMatchObject({ suggestions: [], ungroupedCount: 1 });
    await agent.get(`${API}/memories/suggestions?maxGapHours=0`).expect(400);
  });

  it('reflects a manual correction immediately', async () => {
    const agent = await signUp(app);
    await uploadImage(agent, { gps: GOA, takenAt: '2025:12:10 10:00:00' });
    const undated = await uploadImage(agent, { gps: GOA });
    await agent
      .patch(`${API}/photos/${undated.id}/metadata`)
      .send({ capture: { date: '2025-12-10', time: '12:00:00' } })
      .expect(200);
    const response = await agent.get(`${API}/memories/suggestions`);
    expect(response.body.data.suggestions[0].photoIds).toHaveLength(2);
  });
});

describe('managing memories', () => {
  it('renames, adds, removes and changes the cover', async () => {
    const agent = await signUp(app);
    const { goa, mumbai } = await uploadTrips(agent);
    const { id } = (await create(agent, { title: 'Trip', photoIds: goa })).body.data;
    const patch = (body: object) => agent.patch(`${API}/memories/${id}`).send(body);

    const added = await patch({ title: 'West coast', addPhotoIds: [mumbai[1], goa[0]] }).expect(
      200,
    );
    expect(added.body.data).toMatchObject({
      title: 'West coast',
      photoCount: 3,
      endDate: '2025-12-19',
    });

    expect((await patch({ coverPhotoId: mumbai[1] })).body.data.coverPhotoId).toBe(mumbai[1]);
    const removed = await patch({ removePhotoIds: [mumbai[1]] }).expect(200);
    expect(removed.body.data).toMatchObject({
      photoCount: 2,
      endDate: '2025-12-12',
      coverPhotoId: goa[0],
    });

    const badCover = await patch({ coverPhotoId: mumbai[0] }).expect(400);
    expect(badCover.body.error.code).toBe('INVALID_COVER');
    expect((await agent.get(`${API}/photos?memoryId=${id}`)).body.data.pagination.total).toBe(2);
  });

  it("refuses another user's photographs and memories", async () => {
    const [owner, stranger] = [await signUp(app), await signUp(app)];
    const { goa } = await uploadTrips(owner);
    const own = await uploadImage(stranger);

    const foreign = await create(stranger, { title: 'Stolen', photoIds: [own.id, goa[0]] }).expect(
      400,
    );
    expect(foreign.body.error.code).toBe('INVALID_PHOTO_REFERENCES');
    await create(stranger, { title: 'Ghost', photoIds: ['507f1f77bcf86cd799439011'] }).expect(400);
    await create(stranger, { title: 'Empty', photoIds: [] }).expect(400);

    const { id } = (await create(owner, { title: 'Private', photoIds: goa })).body.data;
    const mine = (await create(stranger, { title: 'Mine', photoIds: [own.id] })).body.data;
    await stranger.get(`${API}/memories/${id}`).expect(404);
    await stranger.patch(`${API}/memories/${id}`).send({ title: 'Changed' }).expect(404);
    await stranger.delete(`${API}/memories/${id}`).expect(404);
    await stranger.get(`${API}/photos?memoryId=${id}`).expect(404);
    await stranger
      .post(`${API}/memories/merge`)
      .send({ title: 'M', memoryIds: [mine.id, id] })
      .expect(404);
    await stranger
      .patch(`${API}/memories/${mine.id}`)
      .send({ addPhotoIds: [goa[0]] })
      .expect(400);
    expect((await owner.get(`${API}/memories/${id}`)).body.data).toMatchObject({
      title: 'Private',
      photoCount: 2,
    });
  });

  it('merges memories without repeating shared photographs', async () => {
    const agent = await signUp(app);
    const { goa, mumbai } = await uploadTrips(agent);
    const first = (await create(agent, { title: 'A', photoIds: goa, description: 'One' })).body
      .data;
    const second = (
      await create(agent, { title: 'B', photoIds: [...mumbai, goa[0]], description: 'Two' })
    ).body.data;
    const merge = (memoryIds: string[]) =>
      agent.post(`${API}/memories/merge`).send({ title: 'December', memoryIds });

    await merge([first.id, first.id]).expect(400);
    const merged = await merge([first.id, second.id]).expect(200);
    expect(merged.body.data).toMatchObject({
      id: first.id,
      title: 'December',
      description: 'One\n\nTwo',
      photoCount: 4,
      startDate: '2025-12-10',
      endDate: '2025-12-19',
      creationSource: 'merge',
    });
    await agent.get(`${API}/memories/${second.id}`).expect(404);
  });

  it('keeps the photographs when a memory is deleted', async () => {
    const agent = await signUp(app);
    const { goa } = await uploadTrips(agent);
    const { id } = (await create(agent, { title: 'Trip', photoIds: goa })).body.data;
    await agent.delete(`${API}/memories/${id}`).expect(200);
    expect((await agent.get(`${API}/photos`)).body.data.pagination.total).toBe(4);
  });
});

describe('consistency after photograph changes', () => {
  it('updates dates, cover and count when a member is deleted or re-dated', async () => {
    const agent = await signUp(app);
    const { goa } = await uploadTrips(agent);
    const { id } = (await create(agent, { title: 'Goa', photoIds: goa })).body.data;
    const read = async () => (await agent.get(`${API}/memories/${id}`).expect(200)).body.data;

    await agent
      .patch(`${API}/photos/${goa[1]}/metadata`)
      .send({ capture: { date: '2025-12-15' } })
      .expect(200);
    expect((await read()).endDate).toBe('2025-12-15');

    await agent.delete(`${API}/photos/${goa[0]}`).expect(200);
    expect(await read()).toMatchObject({
      photoCount: 1,
      startDate: '2025-12-15',
      coverPhotoId: goa[1],
    });

    await agent.delete(`${API}/photos/${goa[1]}`).expect(200);
    expect(await read()).toMatchObject({
      photoCount: 0,
      startDate: null,
      endDate: null,
      coverPhotoId: null,
    });
  });

  it('leaves no reference when a photograph is added to a memory while being deleted', async () => {
    const agent = await signUp(app);
    const { goa, mumbai } = await uploadTrips(agent);
    const { id } = (await create(agent, { title: 'Mumbai', photoIds: mumbai })).body.data;

    // Completes the whole addition after the delete request has started, but
    // just before the photograph is removed. This is the order that lost the update.
    const deleteOne = PhotoModel.deleteOne.bind(PhotoModel);
    const spy = vi.spyOn(PhotoModel, 'deleteOne').mockImplementationOnce((async (
      filter: Parameters<typeof deleteOne>[0],
    ) => {
      const added = await agent.patch(`${API}/memories/${id}`).send({ addPhotoIds: [goa[0]] });
      expect(added.body.data).toMatchObject({ photoCount: 3, startDate: '2025-12-10' });
      return deleteOne(filter);
    }) as never);
    try {
      await agent.delete(`${API}/photos/${goa[0]}`).expect(200);
      expect(spy).toHaveBeenCalledOnce();
    } finally {
      spy.mockRestore();
    }

    expect((await agent.get(`${API}/memories/${id}`).expect(200)).body.data).toMatchObject({
      photoCount: 2,
      startDate: '2025-12-18',
      coverPhotoId: mumbai[0],
    });
  });
});

describe('analytics', () => {
  it('returns zeroes for a new account', async () => {
    const agent = await signUp(app);
    const { data } = (await agent.get(`${API}/analytics/overview`).expect(200)).body;
    expect(data).toEqual({
      totals: {
        photos: 0,
        located: 0,
        unlocated: 0,
        undated: 0,
        needsReview: 0,
        favourites: 0,
        memories: 0,
      },
      firstDate: null,
      lastDate: null,
      byMonth: [],
      topLabels: [],
    });
  });

  it("summarises only the user's own records", async () => {
    const [agent, other] = [await signUp(app), await signUp(app)];
    await uploadTrips(other);
    const { goa } = await uploadTrips(agent);
    const bare = await uploadImage(agent);
    await agent.patch(`${API}/photos/${goa[0]}/metadata`).send({ locationLabel: 'Goa' });
    await agent.patch(`${API}/photos/${bare.id}/favourite`).send({ isFavourite: true });
    await create(agent, { title: 'Goa', photoIds: goa });
    const { data } = (await agent.get(`${API}/analytics/overview`)).body;
    expect(data).toEqual({
      totals: {
        photos: 5,
        located: 4,
        unlocated: 1,
        undated: 1,
        needsReview: 1,
        favourites: 1,
        memories: 1,
      },
      firstDate: '2025-12-10',
      lastDate: '2025-12-19',
      byMonth: [{ month: '2025-12', count: 4 }],
      topLabels: [{ label: 'Goa', count: 1 }],
    });
  });
});
