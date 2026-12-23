import type { MetadataSource, PhotoDto } from '@memorymap/shared';

const LOCALE = 'en-GB';

/** Local dates have no timezone, so they are formatted in UTC to stay on the same day. */
export function formatDate(date: string, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

export const formatMonth = (month: string, options: Intl.DateTimeFormatOptions = {}): string =>
  formatDate(`${month}-01`, { day: undefined, ...options });

export function formatRange(start: string | null, end: string | null): string {
  if (!start || !end) return 'No dates yet';
  if (start === end) return formatDate(start);
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))}–${formatDate(end)}`;
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${formatDate(start, sameYear ? { year: undefined } : {})} – ${formatDate(end)}`;
}

export const formatInstant = (iso: string): string =>
  new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso));

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count.toLocaleString(LOCALE)} ${count === 1 ? one : many}`;

export const photoName = (photo: Pick<PhotoDto, 'title' | 'originalFilename'>): string =>
  photo.title || photo.originalFilename;

export const formatCoordinates = ({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) =>
  `${Math.abs(latitude).toFixed(4)}° ${latitude < 0 ? 'S' : 'N'}, ${Math.abs(longitude).toFixed(4)}° ${longitude < 0 ? 'W' : 'E'}`;

export const SOURCE_LABELS: Record<MetadataSource, string> = {
  exif: 'From the file (EXIF)',
  manual: 'Entered by you',
  missing: 'Missing',
};

/** The last calendar day of a "YYYY-MM" month. */
export function monthRange(month: string): { from: string; to: string } {
  const [year, index] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(year, index, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}
