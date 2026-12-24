import { photoMetadataSchema } from '@memorymap/shared';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  buildCaptureTime,
  extractMetadata,
  normalizeCoordinates,
  normalizeExifDate,
} from '../../src/services/metadata.service';
import { createTestImage } from '../images';

const exifOf = async (image: Buffer) => (await sharp(image).metadata()).exif;

describe('EXIF date normalisation', () => {
  it('keeps the local time and derives UTC when the offset is known', () => {
    const result = normalizeExifDate('2025:12:10 02:30:00', '+05:30');
    expect(result).toMatchObject({
      localDate: '2025-12-10',
      localTime: '02:30:00',
      timezoneOffset: '+05:30',
    });
    // The UTC day differs, which is why the local date is stored separately.
    expect(result?.utc?.toISOString()).toBe('2025-12-09T21:00:00.000Z');
  });

  it('does not invent a UTC instant when the timezone is unknown', () => {
    expect(normalizeExifDate('2025:12:10 14:30:00', undefined)).toEqual({
      localDate: '2025-12-10',
      localTime: '14:30:00',
      timezoneOffset: null,
      utc: null,
    });
  });

  it.each([
    '',
    '   ',
    '0000:00:00 00:00:00',
    '2025:02:30 10:00:00',
    '2025:12:10 25:00:00',
    42,
    null,
    undefined,
  ])('treats %j as missing', (value) => {
    expect(normalizeExifDate(value, undefined)).toBeNull();
  });

  it('ignores a malformed offset but keeps the date', () => {
    expect(normalizeExifDate('2025:12:10 14:30:00', 'local')).toMatchObject({
      localDate: '2025-12-10',
      timezoneOffset: null,
      utc: null,
    });
  });

  it('has no UTC value for a manual date without a time', () => {
    expect(buildCaptureTime('2025-12-10').utc).toBeNull();
  });
});

describe('coordinate normalisation', () => {
  it('accepts zero as a real coordinate', () => {
    expect(normalizeCoordinates(0, 0)).toEqual({ latitude: 0, longitude: 0 });
  });

  it.each([
    [90.01, 0],
    [0, -180.5],
    [Number.NaN, 10],
    [undefined, 10],
    ['15', '73'],
  ])('rejects %j, %j', (latitude, longitude) => {
    expect(normalizeCoordinates(latitude, longitude)).toBeNull();
  });
});

describe('extractMetadata', () => {
  it.each(['jpeg', 'png', 'webp'] as const)('reads permitted fields from %s', async (format) => {
    const image = await createTestImage({
      format,
      takenAt: '2025:12:10 14:30:00',
      offset: '+05:30',
      gps: { latitude: -15.2917, longitude: 73.9 },
      make: 'Demo',
      model: 'Camera 1',
    });
    const result = await extractMetadata(await exifOf(image));
    expect(result.capture).toMatchObject({ localDate: '2025-12-10', localTime: '14:30:00' });
    expect(result.coordinates?.latitude).toBeCloseTo(-15.2917, 4);
    expect(result.coordinates?.longitude).toBeCloseTo(73.9, 4);
    expect(result).toMatchObject({ cameraMake: 'Demo', cameraModel: 'Camera 1' });
  });

  describe('GPS direction references', () => {
    const extractWithRefs = async (latitudeRef?: string, longitudeRef?: string) => {
      const image = await sharp(await createTestImage())
        .withExif({
          IFD2: { DateTimeOriginal: '2025:12:10 14:30:00' },
          IFD3: {
            GPSLatitude: '15/1 30/1 0/1',
            GPSLongitude: '73/1 45/1 0/1',
            ...(latitudeRef && { GPSLatitudeRef: latitudeRef }),
            ...(longitudeRef && { GPSLongitudeRef: longitudeRef }),
          },
        })
        .jpeg()
        .toBuffer();
      return extractMetadata(await exifOf(image));
    };

    it.each([
      ['N', 'E', 15.5, 73.75],
      ['S', 'W', -15.5, -73.75],
    ])('applies %s and %s', async (latitudeRef, longitudeRef, latitude, longitude) => {
      const { coordinates } = await extractWithRefs(latitudeRef, longitudeRef);
      expect(coordinates).toEqual({ latitude, longitude });
    });

    it.each([
      [undefined, undefined],
      [undefined, 'E'],
      ['N', undefined],
      ['X', 'E'],
      ['N', 'X'],
      ['E', 'N'],
      ['s', 'w'],
    ])('treats the location as missing for %j and %j, keeping the date', async (lat, lon) => {
      const result = await extractWithRefs(lat, lon);
      expect(result.coordinates).toBeNull();
      expect(result.capture?.localDate).toBe('2025-12-10');
    });
  });

  it('returns nulls when there is no EXIF', async () => {
    const image = await createTestImage();
    expect(await extractMetadata(await exifOf(image))).toEqual({
      capture: null,
      coordinates: null,
      cameraMake: null,
      cameraModel: null,
    });
  });

  it('treats a damaged EXIF block as missing instead of failing', async () => {
    const result = await extractMetadata(Buffer.from('Exif\0\0not really exif data'));
    expect(result.capture).toBeNull();
    expect(result.coordinates).toBeNull();
  });
});

describe('manual metadata validation', () => {
  const accepts = (value: unknown) => photoMetadataSchema.safeParse(value).success;

  it('accepts corrections, zero coordinates and explicit clearing', () => {
    expect(accepts({ capture: { date: '2025-12-10', time: '09:00:00' } })).toBe(true);
    expect(accepts({ coordinates: { latitude: 0, longitude: 0 } })).toBe(true);
    expect(accepts({ capture: null, coordinates: null })).toBe(true);
  });

  it('rejects impossible dates, bad ranges, lone offsets and empty changes', () => {
    expect(accepts({ capture: { date: '2025-02-30' } })).toBe(false);
    expect(accepts({ coordinates: { latitude: 91, longitude: 0 } })).toBe(false);
    expect(accepts({ capture: { date: '2025-12-10', timezoneOffset: '+05:30' } })).toBe(false);
    expect(accepts({})).toBe(false);
  });
});
