import { isLocalDate, isLocalTime, isUtcOffset, type Coordinates } from '@memorymap/shared';
import exifr from 'exifr';
import { isValidCoordinates } from './geo.service';

/** Only these tags are read. Everything else in the file is ignored. */
const PERMITTED_TAGS = [
  'DateTimeOriginal',
  'OffsetTimeOriginal',
  'GPSLatitude',
  'GPSLatitudeRef',
  'GPSLongitude',
  'GPSLongitudeRef',
  'Make',
  'Model',
];

export interface CaptureTime {
  localDate: string;
  localTime: string | null;
  timezoneOffset: string | null;
  utc: Date | null;
}

export interface ExtractedMetadata {
  capture: CaptureTime | null;
  coordinates: Coordinates | null;
  cameraMake: string | null;
  cameraModel: string | null;
}

/**
 * Builds a capture time from local parts. An absolute UTC instant is produced
 * only when both the time and the offset are known; it is never guessed.
 */
export function buildCaptureTime(
  localDate: string,
  localTime: string | null = null,
  timezoneOffset: string | null = null,
): CaptureTime {
  const utc =
    localTime && timezoneOffset ? new Date(`${localDate}T${localTime}${timezoneOffset}`) : null;
  return { localDate, localTime, timezoneOffset, utc };
}

/** Parses EXIF's "YYYY:MM:DD HH:MM:SS". Returns null for blank or impossible dates. */
export function normalizeExifDate(value: unknown, offset: unknown): CaptureTime | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(value.trim());
  if (!match) return null;
  const localDate = `${match[1]}-${match[2]}-${match[3]}`;
  const localTime = match[4] ?? '';
  if (!isLocalDate(localDate) || !isLocalTime(localTime)) return null;
  const cleanOffset = typeof offset === 'string' ? offset.trim() : '';
  return buildCaptureTime(localDate, localTime, isUtcOffset(cleanOffset) ? cleanOffset : null);
}

export function normalizeCoordinates(latitude: unknown, longitude: unknown): Coordinates | null {
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
  const value = { latitude, longitude };
  return isValidCoordinates(value) ? value : null;
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  // Some cameras pad these fields with NUL bytes.
  const text = value
    .replace(/\p{Cc}/gu, ' ')
    .trim()
    .slice(0, 80);
  return text || null;
}

/**
 * Exifr negates a coordinate only for exactly "S" or "W" and treats anything else
 * as north or east, so without valid references the hemisphere would be a guess.
 */
const hasGpsReferences = (tags: Record<string, unknown>): boolean =>
  (tags.GPSLatitudeRef === 'N' || tags.GPSLatitudeRef === 'S') &&
  (tags.GPSLongitudeRef === 'E' || tags.GPSLongitudeRef === 'W');

export function normalizeMetadata(tags: Record<string, unknown>): ExtractedMetadata {
  return {
    capture: normalizeExifDate(tags.DateTimeOriginal, tags.OffsetTimeOriginal),
    coordinates: hasGpsReferences(tags)
      ? normalizeCoordinates(tags.latitude, tags.longitude)
      : null,
    cameraMake: normalizeText(tags.Make),
    cameraModel: normalizeText(tags.Model),
  };
}

/**
 * Reads permitted fields from the EXIF block that Sharp isolated from the file.
 * Exifr cannot open WebP containers, but it can parse the block from any format.
 * Damaged EXIF is treated as absent: a photograph is still worth keeping.
 */
export async function extractMetadata(exifBlock: Buffer | undefined): Promise<ExtractedMetadata> {
  if (!exifBlock) return normalizeMetadata({});
  const hasPrefix = exifBlock.subarray(0, 6).toString('latin1') === 'Exif\0\0';
  try {
    const tags: unknown = await exifr.parse(hasPrefix ? exifBlock.subarray(6) : exifBlock, {
      pick: PERMITTED_TAGS,
      // Keep dates as raw strings; exifr would otherwise apply the server's timezone.
      reviveValues: false,
      translateValues: false,
    });
    return normalizeMetadata((tags ?? {}) as Record<string, unknown>);
  } catch {
    return normalizeMetadata({});
  }
}
