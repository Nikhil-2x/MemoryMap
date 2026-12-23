import {
  MAX_PHOTOS_PER_MEMORY,
  type GroupingOptions,
  type MemoryDto,
  type MemoryPageDto,
  type MemoryQuery,
  type MemoryRef,
  type MemorySource,
  type MergeMemoriesInput,
  type SuggestionsDto,
  type UpdateMemoryInput,
} from '@memorymap/shared';
import type { Types } from 'mongoose';
import { MemoryModel, type MemoryDocument } from '../models/memory';
import { PhotoModel } from '../models/photo';
import { AppError, notFound } from '../utils/errors';
import { paginate } from '../utils/respond';
import { groupPhotos } from './grouping.service';
import { findOwnedMemory, requireOwnedPhotoIds } from './ownership.service';

/** Upper bound on photographs considered for suggestions in one request. */
const MAX_GROUPING_INPUT = 5000;

const toMemoryDto = (memory: MemoryDocument): MemoryDto => ({
  id: memory.id,
  title: memory.title,
  description: memory.description,
  photoCount: memory.photoIds.length,
  startDate: memory.startDate ?? null,
  endDate: memory.endDate ?? null,
  coverPhotoId: memory.coverPhotoId?.toString() ?? null,
  creationSource: memory.creationSource,
  createdAt: memory.createdAt.toISOString(),
  updatedAt: memory.updatedAt.toISOString(),
});

const tooManyPhotos = () =>
  new AppError(400, 'MEMORY_TOO_LARGE', `A memory can hold ${MAX_PHOTOS_PER_MEMORY} photographs`);

/**
 * Recomputes the dates, cover and membership of a memory from the photographs
 * that exist now. Called after every change that could affect them.
 */
async function syncDerivedFields(memoryId: Types.ObjectId): Promise<MemoryDocument> {
  const memory = await MemoryModel.findById(memoryId);
  if (!memory) throw notFound('Memory');
  const photos = await PhotoModel.find({ _id: { $in: memory.photoIds }, ownerId: memory.ownerId })
    .select('capturedLocalDate')
    .sort({ capturedLocalDate: 1, capturedLocalTime: 1, _id: 1 })
    .lean();
  const existing = new Set(photos.map((photo) => photo._id.toString()));
  const missing = memory.photoIds.filter((id) => !existing.has(id.toString()));
  const dated = photos.filter((photo) => photo.capturedLocalDate);
  const cover = memory.coverPhotoId?.toString();
  const coverPhotoId =
    cover && existing.has(cover) ? memory.coverPhotoId : (dated[0] ?? photos[0])?._id;

  const derived = {
    startDate: dated[0]?.capturedLocalDate,
    endDate: dated.at(-1)?.capturedLocalDate,
    coverPhotoId,
  };
  const present = Object.entries(derived).filter(([, value]) => value);
  const absent = Object.entries(derived).filter(([, value]) => !value);
  const updated = await MemoryModel.findByIdAndUpdate(
    memoryId,
    {
      $set: Object.fromEntries(present),
      $unset: Object.fromEntries(absent.map(([key]) => [key, 1])),
      // $pull, not a full overwrite, so a concurrent addition is not lost.
      ...(missing.length > 0 && { $pull: { photoIds: { $in: missing } } }),
    },
    { returnDocument: 'after' },
  );
  if (!updated) throw notFound('Memory');
  return updated;
}

/** Refreshes each memory that contains the photograph, for example after a date change. */
export async function syncMemoriesContaining(ownerId: string, photoId: string): Promise<void> {
  const memories = await MemoryModel.find({ ownerId, photoIds: photoId }).select('_id').lean();
  for (const memory of memories) await syncDerivedFields(memory._id);
}

/** Maps each photograph id to the memories that contain it. */
export async function memoriesByPhoto(
  ownerId: string,
  photoIds: Types.ObjectId[],
): Promise<Map<string, MemoryRef[]>> {
  const wanted = new Set(photoIds.map(String));
  const memories = await MemoryModel.find({ ownerId, photoIds: { $in: photoIds } })
    .select('title photoIds')
    .sort({ createdAt: 1 })
    .lean();
  const result = new Map<string, MemoryRef[]>();
  for (const memory of memories) {
    const ref = { id: memory._id.toString(), title: memory.title };
    for (const id of memory.photoIds.map(String)) {
      if (wanted.has(id)) result.set(id, [...(result.get(id) ?? []), ref]);
    }
  }
  return result;
}

export async function listMemories(ownerId: string, query: MemoryQuery): Promise<MemoryPageDto> {
  const [memories, total] = await Promise.all([
    MemoryModel.find({ ownerId })
      .sort({ startDate: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    MemoryModel.countDocuments({ ownerId }),
  ]);
  return {
    memories: memories.map(toMemoryDto),
    pagination: paginate(query.page, query.limit, total),
  };
}

export const getMemory = async (ownerId: string, memoryId: string): Promise<MemoryDto> =>
  toMemoryDto(await findOwnedMemory(ownerId, memoryId));

export async function createMemory(
  ownerId: string,
  input: {
    title: string;
    description?: string | undefined;
    photoIds: string[];
    creationSource: MemorySource;
  },
): Promise<MemoryDto> {
  const photoIds = await requireOwnedPhotoIds(ownerId, input.photoIds);
  const memory = await MemoryModel.create({
    ownerId,
    title: input.title,
    description: input.description ?? '',
    photoIds,
    creationSource: input.creationSource,
  });
  return toMemoryDto(await syncDerivedFields(memory._id));
}

export async function updateMemory(
  ownerId: string,
  memoryId: string,
  input: UpdateMemoryInput,
): Promise<MemoryDto> {
  const memory = await findOwnedMemory(ownerId, memoryId);
  const { title, description, addPhotoIds = [], removePhotoIds = [], coverPhotoId } = input;

  const toAdd = addPhotoIds.length > 0 ? await requireOwnedPhotoIds(ownerId, addPhotoIds) : [];
  const removed = new Set(removePhotoIds.map((id) => id.toLowerCase()));
  const members = new Set(
    [...memory.photoIds, ...toAdd].map(String).filter((id) => !removed.has(id)),
  );
  if (members.size > MAX_PHOTOS_PER_MEMORY) throw tooManyPhotos();
  if (coverPhotoId && !members.has(coverPhotoId.toLowerCase())) {
    throw new AppError(400, 'INVALID_COVER', 'The cover must be a photograph in this memory');
  }

  const filter = { _id: memory._id, ownerId };
  await MemoryModel.updateOne(filter, {
    $set: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(coverPhotoId && { coverPhotoId }),
    },
    $addToSet: { photoIds: { $each: toAdd } },
  });
  // MongoDB cannot add to and pull from one array in a single update.
  if (removed.size > 0) {
    await MemoryModel.updateOne(filter, { $pull: { photoIds: { $in: [...removed] } } });
  }
  return toMemoryDto(await syncDerivedFields(memory._id));
}

/** Removes the collection only. Its photographs are untouched. */
export async function deleteMemory(ownerId: string, memoryId: string): Promise<void> {
  const result = await MemoryModel.deleteOne({ _id: memoryId, ownerId });
  if (result.deletedCount === 0) throw notFound('Memory');
}

/**
 * Combines memories into the first one, then deletes the others. The order
 * matters without transactions: a failure midway leaves an extra memory behind
 * and never loses a photograph's membership.
 */
export async function mergeMemories(
  ownerId: string,
  input: MergeMemoriesInput,
): Promise<MemoryDto> {
  const ids = [...new Set(input.memoryIds)];
  const memories = await Promise.all(ids.map((id) => findOwnedMemory(ownerId, id)));
  const target = memories[0] as MemoryDocument;
  const others = memories.slice(1);
  const photoIds = [...new Set(memories.flatMap((memory) => memory.photoIds.map(String)))];
  if (photoIds.length > MAX_PHOTOS_PER_MEMORY) throw tooManyPhotos();

  const descriptions = memories.map((memory) => memory.description).filter(Boolean);
  await MemoryModel.updateOne(
    { _id: target._id, ownerId },
    {
      $set: {
        title: input.title,
        description: descriptions.join('\n\n').slice(0, 2000),
        creationSource: 'merge',
      },
      $addToSet: { photoIds: { $each: photoIds } },
    },
  );
  await MemoryModel.deleteMany({ _id: { $in: others.map((memory) => memory._id) }, ownerId });
  return toMemoryDto(await syncDerivedFields(target._id));
}

/**
 * Suggestions are computed on demand and never stored. Photographs already in a
 * memory are excluded, so refreshing cannot alter anything the user created.
 */
export async function suggestMemories(
  ownerId: string,
  options: GroupingOptions,
): Promise<SuggestionsDto> {
  const assigned = await MemoryModel.distinct('photoIds', { ownerId });
  const photos = await PhotoModel.find({
    ownerId,
    _id: { $nin: assigned },
    capturedLocalDate: { $exists: true },
  })
    .select('capturedLocalDate capturedLocalTime location locationLabel')
    .sort({ capturedLocalDate: -1, capturedLocalTime: -1, _id: -1 })
    .limit(MAX_GROUPING_INPUT)
    .lean();

  const groups = groupPhotos(
    photos.map((photo) => {
      const [longitude, latitude] = photo.location?.coordinates ?? [];
      return {
        id: photo._id.toString(),
        localDate: photo.capturedLocalDate ?? null,
        localTime: photo.capturedLocalTime ?? null,
        coordinates:
          latitude === undefined || longitude === undefined ? null : { latitude, longitude },
        locationLabel: photo.locationLabel ?? null,
      };
    }),
    options,
  );
  const suggestions = groups
    .filter((group) => group.photoIds.length >= 2 && group.photoIds.length <= MAX_PHOTOS_PER_MEMORY)
    .reverse();
  return {
    suggestions,
    ungroupedCount: groups.filter((group) => group.photoIds.length === 1).length,
    thresholds: options,
  };
}
