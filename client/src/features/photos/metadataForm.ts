import {
  isLocalDate,
  isUtcOffset,
  type PhotoDto,
  type PhotoMetadataInput,
} from '@memorymap/shared';
import * as z from 'zod';

const optionalNumber = (limit: number, name: string) =>
  z
    .string()
    .trim()
    .refine(
      (value) =>
        value === '' || (Number.isFinite(Number(value)) && Math.abs(Number(value)) <= limit),
      {
        message: `${name} must be between -${limit} and ${limit}`,
      },
    );

/** The form holds strings; an empty string means "not known". */
export const metadataFormSchema = z
  .object({
    date: z.string().refine((value) => value === '' || isLocalDate(value), 'Enter a valid date'),
    time: z.string(),
    offset: z
      .string()
      .trim()
      .refine((value) => value === '' || isUtcOffset(value), 'Use a form such as +05:30'),
    label: z.string().trim().max(120, 'Use at most 120 characters'),
    latitude: optionalNumber(90, 'Latitude'),
    longitude: optionalNumber(180, 'Longitude'),
  })
  .superRefine((value, context) => {
    const problem = (path: string, message: string) =>
      context.addIssue({ code: 'custom', path: [path], message });
    if (!value.date && (value.time || value.offset))
      problem('date', 'Add a date to go with the time');
    if (value.offset && !value.time) problem('time', 'Add a time to go with the UTC offset');
    if (value.latitude && !value.longitude) problem('longitude', 'Add a longitude');
    if (value.longitude && !value.latitude) problem('latitude', 'Add a latitude');
  });

export type MetadataForm = z.infer<typeof metadataFormSchema>;

export const toMetadataForm = (photo: PhotoDto): MetadataForm => ({
  date: photo.capturedLocalDate ?? '',
  time: photo.capturedLocalTime ?? '',
  offset: photo.captureTimezoneOffset ?? '',
  label: photo.locationLabel ?? '',
  latitude: photo.coordinates ? String(photo.coordinates.latitude) : '',
  longitude: photo.coordinates ? String(photo.coordinates.longitude) : '',
});

/** Browsers omit the seconds from a time input when they are zero. */
const withSeconds = (time: string) => (time.length === 5 ? `${time}:00` : time);

/**
 * Sends only what changed. An untouched EXIF value must not be resubmitted, or
 * it would be relabelled as entered by hand.
 */
export function toMetadataPatch(photo: PhotoDto, form: MetadataForm): PhotoMetadataInput | null {
  const before = toMetadataForm(photo);
  const time = withSeconds(form.time);
  const patch: PhotoMetadataInput = {};
  if (form.date !== before.date || time !== before.time || form.offset !== before.offset) {
    patch.capture = form.date
      ? { date: form.date, time: time || null, timezoneOffset: form.offset || null }
      : null;
  }
  if (form.latitude !== before.latitude || form.longitude !== before.longitude) {
    // Compared as text, because "0" is a valid coordinate.
    patch.coordinates =
      form.latitude !== '' && form.longitude !== ''
        ? { latitude: Number(form.latitude), longitude: Number(form.longitude) }
        : null;
  }
  if (form.label !== before.label) patch.locationLabel = form.label || null;
  return Object.keys(patch).length > 0 ? patch : null;
}
