import type {
  MapPhotosDto,
  MapQuery,
  MemoryRef,
  PhotoDetailsInput,
  PhotoDto,
  PhotoMetadataInput,
  PhotoPageDto,
  PhotoQuery,
  TimelineDto,
  TimelineQuery,
  TimelineYearDto,
  UploadResultDto,
} from '@memorymap/shared';
import { Types, type QueryFilter } from 'mongoose';
import { PhotoModel, type Photo, type PhotoDocument } from '../models/photo';
import { AppError, isDuplicateKeyError, notFound } from '../utils/errors';
import { paginate } from '../utils/respond';
import { duplicatePhotoError, fingerprint } from './duplicate.service';
import { OUTPUT_MIME_TYPE, processImage } from './image.service';
import { memoriesByPhoto, syncMemoriesContaining } from './memory.service';
import { buildCaptureTime, extractMetadata, type CaptureTime } from './metadata.service';
import { findOwnedMemory, findOwnedPhoto } from './ownership.service';

const MAX_MAP_FEATURES = 5000;

function toPhotoDto(photo: PhotoDocument, memories: MemoryRef[] = []): PhotoDto {
  const [longitude, latitude] = photo.location?.coordinates ?? [];
  return {
    id: photo.id,
    title: photo.title,
    notes: photo.notes,
    originalFilename: photo.originalFilename,
    mimeType: photo.mimeType,
    originalSize: photo.originalSize,
    width: photo.width,
    height: photo.height,
    capturedLocalDate: photo.capturedLocalDate ?? null,
    capturedLocalTime: photo.capturedLocalTime ?? null,
    captureTimezoneOffset: photo.captureTimezoneOffset ?? null,
    capturedAtUtc: photo.capturedAtUtc?.toISOString() ?? null,
    dateSource: photo.dateSource,
    coordinates: latitude === undefined || longitude === undefined ? null : { latitude, longitude },
    locationLabel: photo.locationLabel ?? null,
    locationSource: photo.locationSource,
    cameraMake: photo.cameraMake ?? null,
    cameraModel: photo.cameraModel ?? null,
    isFavourite: photo.isFavourite,
    memories,
    uploadedAt: photo.createdAt.toISOString(),
  };
}

async function toPhotoDtos(ownerId: string, photos: PhotoDocument[]): Promise<PhotoDto[]> {
  const memories = await memoriesByPhoto(
    ownerId,
    photos.map((photo) => photo._id),
  );
  return photos.map((photo) => toPhotoDto(photo, memories.get(photo.id)));
}

const captureFields = (capture: CaptureTime) => ({
  capturedLocalDate: capture.localDate,
  capturedLocalTime: capture.localTime ?? undefined,
  captureTimezoneOffset: capture.timezoneOffset ?? undefined,
  capturedAtUtc: capture.utc ?? undefined,
});

/* ---------------------------------------------------------------- upload */

export interface UploadOptions {
  ownerId: string;
  filename: string;
  bytes: Buffer;
  retainGps: boolean;
  maxPhotos: number;
}

/** Keeps only the final path segment and removes control characters. */
export function cleanFilename(name: string): string {
  const base = name.split(/[\\/]/).at(-1) ?? '';
  return (
    base
      .replace(/\p{Cc}/gu, '')
      .trim()
      .slice(0, 255) || 'photo'
  );
}

export async function uploadPhoto(options: UploadOptions): Promise<UploadResultDto> {
  const { ownerId, bytes, retainGps } = options;
  const fileHash = fingerprint(bytes);

  // A cheap early answer that avoids decoding. The unique index below is what
  // actually guarantees uniqueness when identical uploads race.
  const [duplicate, count] = await Promise.all([
    PhotoModel.exists({ ownerId, fileHash }),
    PhotoModel.countDocuments({ ownerId }),
  ]);
  if (duplicate) throw duplicatePhotoError();
  if (count >= options.maxPhotos) {
    throw new AppError(
      403,
      'PHOTO_LIMIT_REACHED',
      `Your collection is full (${options.maxPhotos})`,
    );
  }

  const image = await processImage(bytes);
  const metadata = await extractMetadata(image.exifBlock);
  const coordinates = retainGps ? metadata.coordinates : null;

  try {
    const photo = await PhotoModel.create({
      ownerId,
      fileHash,
      originalFilename: cleanFilename(options.filename),
      mimeType: image.mimeType,
      originalSize: bytes.length,
      width: image.width,
      height: image.height,
      ...(metadata.capture && captureFields(metadata.capture)),
      dateSource: metadata.capture ? 'exif' : 'missing',
      ...(coordinates && {
        location: { type: 'Point', coordinates: [coordinates.longitude, coordinates.latitude] },
      }),
      locationSource: coordinates ? 'exif' : 'missing',
      cameraMake: metadata.cameraMake ?? undefined,
      cameraModel: metadata.cameraModel ?? undefined,
      previewData: image.preview,
      thumbnailData: image.thumbnail,
      previewMimeType: OUTPUT_MIME_TYPE,
      thumbnailMimeType: OUTPUT_MIME_TYPE,
    });
    return { photo: toPhotoDto(photo), gpsDiscarded: !retainGps && metadata.coordinates !== null };
  } catch (error) {
    if (isDuplicateKeyError(error)) throw duplicatePhotoError();
    throw error;
  }
}

/* --------------------------------------------------------------- reading */

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const dateFilter = ({ from, to }: { from?: string | undefined; to?: string | undefined }) =>
  from || to ? { $gte: from ?? '0000', $lte: to ?? '9999' } : undefined;

async function memoryFilter(ownerId: string, memoryId: string | undefined) {
  if (!memoryId) return [];
  const memory = await findOwnedMemory(ownerId, memoryId);
  return [{ _id: { $in: memory.photoIds } }];
}

const REVIEW_FILTERS: Record<NonNullable<PhotoQuery['review']>, QueryFilter<Photo>> = {
  any: { $or: [{ locationSource: 'missing' }, { dateSource: 'missing' }] },
  location: { locationSource: 'missing' },
  date: { dateSource: 'missing' },
  both: { locationSource: 'missing', dateSource: 'missing' },
};

const PHOTO_SORT = {
  'captured-desc': { capturedLocalDate: -1, capturedLocalTime: -1, _id: -1 },
  'captured-asc': { capturedLocalDate: 1, capturedLocalTime: 1, _id: 1 },
  'uploaded-desc': { createdAt: -1, _id: -1 },
} as const;

export async function listPhotos(ownerId: string, query: PhotoQuery): Promise<PhotoPageDto> {
  // Conditions are combined with $and so that no filter can replace another.
  const conditions: QueryFilter<Photo>[] = [
    { ownerId },
    ...(await memoryFilter(ownerId, query.memoryId)),
  ];
  const dates = dateFilter(query);
  if (dates) conditions.push({ capturedLocalDate: dates });
  if (query.q) {
    const pattern = { $regex: escapeRegex(query.q), $options: 'i' };
    conditions.push({
      $or: [{ title: pattern }, { originalFilename: pattern }, { locationLabel: pattern }],
    });
  }
  if (query.located) conditions.push({ location: { $exists: query.located === 'yes' } });
  if (query.dated) conditions.push({ capturedLocalDate: { $exists: query.dated === 'yes' } });
  if (query.favourite) conditions.push({ isFavourite: true });
  if (query.review) conditions.push(REVIEW_FILTERS[query.review]);

  const filter = { $and: conditions };
  const [photos, total] = await Promise.all([
    PhotoModel.find(filter)
      .sort(PHOTO_SORT[query.sort])
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    PhotoModel.countDocuments(filter),
  ]);
  return {
    photos: await toPhotoDtos(ownerId, photos),
    pagination: paginate(query.page, query.limit, total),
  };
}

export async function getPhoto(ownerId: string, photoId: string): Promise<PhotoDto> {
  const [photo] = await toPhotoDtos(ownerId, [await findOwnedPhoto(ownerId, photoId)]);
  return photo as PhotoDto;
}

export interface StoredImage {
  etag: string;
  mimeType: string;
  /** Null when the caller already holds the current version. */
  data: Buffer | null;
}

export async function getImage(
  ownerId: string,
  photoId: string,
  variant: 'preview' | 'thumbnail',
  knownEtag: string | undefined,
): Promise<StoredImage> {
  const photo = await findOwnedPhoto(ownerId, photoId, `fileHash ${variant}MimeType`);
  const etag = `"${photo.fileHash.slice(0, 32)}-${variant}"`;
  const mimeType = photo[`${variant}MimeType`];
  if (knownEtag === etag) return { etag, mimeType, data: null };
  const withData = await findOwnedPhoto(ownerId, photoId, `+${variant}Data`);
  return { etag, mimeType, data: withData[`${variant}Data`] };
}

export async function getMapPhotos(ownerId: string, query: MapQuery): Promise<MapPhotosDto> {
  const dates = dateFilter(query);
  const photos = await PhotoModel.find({
    $and: [
      { ownerId, location: { $exists: true } },
      ...(await memoryFilter(ownerId, query.memoryId)),
      ...(dates ? [{ capturedLocalDate: dates }] : []),
    ],
  })
    .select('title originalFilename capturedLocalDate locationLabel location')
    .sort(PHOTO_SORT['captured-desc'])
    .limit(MAX_MAP_FEATURES + 1)
    .lean();
  return {
    type: 'FeatureCollection',
    features: photos.slice(0, MAX_MAP_FEATURES).map((photo) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: photo.location?.coordinates as [number, number] },
      properties: {
        id: photo._id.toString(),
        title: photo.title || photo.originalFilename,
        date: photo.capturedLocalDate ?? null,
        locationLabel: photo.locationLabel ?? null,
      },
    })),
    truncated: photos.length > MAX_MAP_FEATURES,
  };
}

export async function getTimeline(ownerId: string, query: TimelineQuery): Promise<TimelineDto> {
  const dates = dateFilter(query) ?? { $exists: true };
  const filter = { ownerId, capturedLocalDate: dates };
  const [photos, perDay, undatedCount] = await Promise.all([
    PhotoModel.find(filter)
      .sort(PHOTO_SORT[query.sort === 'newest' ? 'captured-desc' : 'captured-asc'])
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    PhotoModel.aggregate<{ _id: string; count: number }>([
      // Aggregation does not cast, so the owner id has to be an ObjectId here.
      { $match: { ownerId: new Types.ObjectId(ownerId), capturedLocalDate: dates } },
      { $group: { _id: '$capturedLocalDate', count: { $sum: 1 } } },
      { $sort: { _id: query.sort === 'newest' ? -1 : 1 } },
    ]),
    PhotoModel.countDocuments({ ownerId, capturedLocalDate: { $exists: false } }),
  ]);

  const countByDate = new Map(perDay.map((day) => [day._id, day.count]));
  const days = new Map<string, PhotoDto[]>();
  for (const photo of await toPhotoDtos(ownerId, photos)) {
    const date = photo.capturedLocalDate as string;
    days.set(date, [...(days.get(date) ?? []), photo]);
  }
  const total = perDay.reduce((sum, day) => sum + day.count, 0);
  return {
    days: [...days].map(([date, items]) => ({
      date,
      count: countByDate.get(date) ?? items.length,
      photos: items,
    })),
    index: buildTimelineIndex(perDay),
    undatedCount,
    pagination: paginate(query.page, query.limit, total),
  };
}

/** Rolls daily counts up into months and years, preserving the given order. */
function buildTimelineIndex(perDay: { _id: string; count: number }[]): TimelineYearDto[] {
  const years: TimelineYearDto[] = [];
  for (const { _id: date, count } of perDay) {
    const [yearKey, monthKey] = [date.slice(0, 4), date.slice(0, 7)];
    let year = years.at(-1);
    if (year?.year !== yearKey) {
      year = { year: yearKey, count: 0, months: [] };
      years.push(year);
    }
    let month = year.months.at(-1);
    if (month?.month !== monthKey) {
      month = { month: monthKey, count: 0 };
      year.months.push(month);
    }
    year.count += count;
    month.count += count;
  }
  return years;
}

/* --------------------------------------------------------------- changes */

export async function updateDetails(
  ownerId: string,
  photoId: string,
  input: PhotoDetailsInput,
): Promise<PhotoDto> {
  const photo = await findOwnedPhoto(ownerId, photoId);
  photo.set(input);
  await photo.save();
  return getPhoto(ownerId, photoId);
}

export async function setFavourite(
  ownerId: string,
  photoId: string,
  isFavourite: boolean,
): Promise<PhotoDto> {
  const photo = await findOwnedPhoto(ownerId, photoId);
  photo.isFavourite = isFavourite;
  await photo.save();
  return getPhoto(ownerId, photoId);
}

/** Applies manual corrections. A field left out is kept; a null field is cleared. */
export async function updateMetadata(
  ownerId: string,
  photoId: string,
  input: PhotoMetadataInput,
): Promise<PhotoDto> {
  const photo = await findOwnedPhoto(ownerId, photoId);
  if (input.capture !== undefined) {
    const cleared = {
      capturedLocalDate: undefined,
      capturedLocalTime: undefined,
      captureTimezoneOffset: undefined,
      capturedAtUtc: undefined,
    };
    const { capture } = input;
    photo.set(
      capture
        ? captureFields(buildCaptureTime(capture.date, capture.time, capture.timezoneOffset))
        : cleared,
    );
    photo.dateSource = capture ? 'manual' : 'missing';
  }
  if (input.coordinates !== undefined) {
    const { coordinates } = input;
    photo.set(
      'location',
      coordinates
        ? { type: 'Point', coordinates: [coordinates.longitude, coordinates.latitude] }
        : undefined,
    );
    photo.locationSource = coordinates ? 'manual' : 'missing';
  }
  if (input.locationLabel !== undefined)
    photo.set('locationLabel', input.locationLabel || undefined);
  await photo.save();
  if (input.capture !== undefined) await syncMemoriesContaining(ownerId, photoId);
  return getPhoto(ownerId, photoId);
}

/**
 * Deletes the photograph first, then its references. Any reference left behind
 * by a crash is removed the next time that memory is synchronised.
 *
 * Memories are looked up only after the deletion. Checking beforehand would miss
 * one that a concurrent request adds the photograph to in the meantime.
 */
export async function deletePhoto(ownerId: string, photoId: string): Promise<void> {
  const result = await PhotoModel.deleteOne({ _id: photoId, ownerId });
  if (result.deletedCount === 0) throw notFound('Photograph');
  await syncMemoriesContaining(ownerId, photoId);
}
