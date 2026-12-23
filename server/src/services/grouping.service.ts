import {
  isLocalDate,
  isLocalTime,
  type Coordinates,
  type GroupingOptions,
} from '@memorymap/shared';
import { distanceKm, isValidCoordinates } from './geo.service';

export interface GroupablePhoto {
  id: string;
  localDate: string | null;
  localTime: string | null;
  coordinates: Coordinates | null;
  locationLabel: string | null;
}

export interface PhotoGroup {
  id: string;
  kind: 'place-and-time' | 'time-only';
  photoIds: string[];
  startDate: string;
  endDate: string;
  /** Furthest photograph from the anchor. Null for time-only groups. */
  maxDistanceKm: number | null;
  suggestedTitle: string;
  reason: string;
}

interface DatedPhoto extends GroupablePhoto {
  localDate: string;
  /** Local wall-clock time on a UTC scale. Only for ordering and differences. */
  sortTime: number;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Drops repeats and undated photographs, then puts the rest in one stable order. */
function prepare(photos: GroupablePhoto[]): DatedPhoto[] {
  const unique = new Map<string, DatedPhoto>();
  for (const photo of photos) {
    const { localDate, localTime } = photo;
    if (!localDate || !isLocalDate(localDate)) continue;
    const time = localTime && isLocalTime(localTime) ? localTime : '00:00:00';
    unique.set(photo.id, { ...photo, localDate, sortTime: Date.parse(`${localDate}T${time}Z`) });
  }
  return [...unique.values()].sort(
    (a, b) => a.sortTime - b.sortTime || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/** Inclusive: the 10th to the 12th is three calendar days. */
const calendarDays = (start: string, end: string): number =>
  Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1;

/**
 * Splits ordered photographs in a single pass. Distance and duration are always
 * measured from the group's first photograph, the anchor. Comparing neighbours
 * instead would let a long journey chain into one endless group.
 */
function split(photos: DatedPhoto[], options: GroupingOptions): DatedPhoto[][] {
  const groups: DatedPhoto[][] = [];
  let current: DatedPhoto[] = [];
  for (const photo of photos) {
    const anchor = current[0];
    const previous = current.at(-1);
    const belongs =
      anchor !== undefined &&
      previous !== undefined &&
      photo.sortTime - previous.sortTime <= options.maxGapHours * HOUR_MS &&
      calendarDays(anchor.localDate, photo.localDate) <= options.maxDurationDays &&
      (!anchor.coordinates ||
        !photo.coordinates ||
        distanceKm(anchor.coordinates, photo.coordinates) <= options.maxDistanceKm);
    if (belongs) {
      current.push(photo);
    } else {
      current = [photo];
      groups.push(current);
    }
  }
  return groups;
}

export function formatDateRange(start: string, end: string): string {
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(Date.parse(date));
  const full = format(end, { day: 'numeric', month: 'long', year: 'numeric' });
  if (start === end) return full;
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))}–${full}`;
  if (start.slice(0, 4) === end.slice(0, 4)) {
    return `${format(start, { day: 'numeric', month: 'long' })} – ${full}`;
  }
  return `${format(start, { day: 'numeric', month: 'long', year: 'numeric' })} – ${full}`;
}

/** The label used most often in the group. Ties go to the earliest photograph. */
function commonLabel(photos: DatedPhoto[]): string | null {
  const counts = new Map<string, number>();
  for (const { locationLabel } of photos) {
    if (locationLabel) counts.set(locationLabel, (counts.get(locationLabel) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [label, count] of counts) {
    if (best === null || count > (counts.get(best) ?? 0)) best = label;
  }
  return best;
}

function describeDistance(km: number): string {
  if (km < 1) return 'within 1 km';
  return `within ${Math.ceil(km)} km`;
}

function toGroup(photos: DatedPhoto[], kind: PhotoGroup['kind']): PhotoGroup {
  const first = photos[0] as DatedPhoto;
  const last = photos.at(-1) as DatedPhoto;
  const anchor = first.coordinates;
  const maxDistanceKm = anchor
    ? photos.reduce(
        (max, { coordinates }) =>
          coordinates ? Math.max(max, distanceKm(anchor, coordinates)) : max,
        0,
      )
    : null;

  const days = calendarDays(first.localDate, last.localDate);
  const count = `${photos.length} ${photos.length === 1 ? 'photograph was' : 'photographs were'}`;
  const when = days === 1 ? 'on the same day' : `within ${days} calendar days`;
  const where =
    maxDistanceKm === null
      ? '. None of them has a location, so only their dates were compared'
      : ` and ${describeDistance(maxDistanceKm)} of the group's first photograph`;

  const range = formatDateRange(first.localDate, last.localDate);
  const label = commonLabel(photos);
  return {
    id: `${kind}-${first.id}-${last.id}-${photos.length}`,
    kind,
    photoIds: photos.map((photo) => photo.id),
    startDate: first.localDate,
    endDate: last.localDate,
    maxDistanceKm,
    suggestedTitle: label ? `${label}, ${range}` : range,
    reason: `Grouped because ${count} captured ${when}${where}.`,
  };
}

/**
 * Deterministically groups photographs into candidate events. Photographs with
 * no location are grouped separately by time, and never given a location.
 */
export function groupPhotos(photos: GroupablePhoto[], options: GroupingOptions): PhotoGroup[] {
  const dated = prepare(photos).map((photo) => ({
    ...photo,
    coordinates:
      photo.coordinates && isValidCoordinates(photo.coordinates) ? photo.coordinates : null,
  }));
  const located = dated.filter((photo) => photo.coordinates);
  const unlocated = dated.filter((photo) => !photo.coordinates);
  return [
    ...split(located, options).map((group) => toGroup(group, 'place-and-time')),
    ...split(unlocated, options).map((group) => toGroup(group, 'time-only')),
  ].sort((a, b) =>
    a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : a.id < b.id ? -1 : 1,
  );
}
