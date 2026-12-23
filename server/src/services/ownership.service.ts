import type { Types } from 'mongoose';
import { MemoryModel, type MemoryDocument } from '../models/memory';
import { PhotoModel, type PhotoDocument } from '../models/photo';
import { AppError, notFound } from '../utils/errors';

/**
 * Every lookup by id goes through here, so the owner filter cannot be forgotten.
 * A record owned by someone else is reported exactly like one that does not exist.
 */
export async function findOwnedPhoto(
  ownerId: string,
  photoId: string,
  projection?: string,
): Promise<PhotoDocument> {
  const query = PhotoModel.findOne({ _id: photoId, ownerId });
  const photo = await (projection ? query.select(projection) : query);
  if (!photo) throw notFound('Photograph');
  return photo;
}

export async function findOwnedMemory(ownerId: string, memoryId: string): Promise<MemoryDocument> {
  const memory = await MemoryModel.findOne({ _id: memoryId, ownerId });
  if (!memory) throw notFound('Memory');
  return memory;
}

/** Deduplicates ids and confirms that the user owns every one of them. */
export async function requireOwnedPhotoIds(
  ownerId: string,
  photoIds: string[],
): Promise<Types.ObjectId[]> {
  const unique = [...new Set(photoIds.map((id) => id.toLowerCase()))];
  const owned = await PhotoModel.find({ _id: { $in: unique }, ownerId })
    .select('_id')
    .lean();
  if (owned.length !== unique.length) {
    throw new AppError(
      400,
      'INVALID_PHOTO_REFERENCES',
      'One or more photographs do not exist in your collection',
    );
  }
  return owned.map((photo) => photo._id);
}
