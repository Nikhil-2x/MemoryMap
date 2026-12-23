import type { TimelineDto } from '@memorymap/shared';
import { describe, expect, it } from 'vitest';
import {
  metadataFormSchema,
  toMetadataForm,
  toMetadataPatch,
} from '../src/features/photos/metadataForm';
import { toMonths } from '../src/features/photos/timeline';
import { formatCoordinates, formatRange, monthRange } from '../src/utils/format';
import { photo } from './helpers';

describe('metadata form', () => {
  const original = photo();
  const form = toMetadataForm(original);

  it('sends nothing when nothing changed', () => {
    expect(toMetadataPatch(original, form)).toBeNull();
  });

  it('sends only the changed part, so other values keep their EXIF source', () => {
    expect(toMetadataPatch(original, { ...form, label: 'Panaji' })).toEqual({
      locationLabel: 'Panaji',
    });
  });

  it('keeps zero coordinates and adds missing seconds', () => {
    const patch = toMetadataPatch(original, {
      ...form,
      latitude: '0',
      longitude: '0',
      time: '09:15',
    });
    expect(patch).toEqual({
      coordinates: { latitude: 0, longitude: 0 },
      capture: { date: '2025-12-10', time: '09:15:00', timezoneOffset: '+05:30' },
    });
  });

  it('clears values with null', () => {
    const cleared = { date: '', time: '', offset: '', label: '', latitude: '', longitude: '' };
    expect(toMetadataPatch(original, cleared)).toEqual({
      capture: null,
      coordinates: null,
      locationLabel: null,
    });
  });

  it.each([
    [{ latitude: '91' }, 'latitude'],
    [{ latitude: 'north' }, 'latitude'],
    [{ longitude: '' }, 'longitude'],
    [{ date: '' }, 'date'],
    [{ time: '' }, 'time'],
    [{ offset: '5.5' }, 'offset'],
  ])('rejects %j', (changes, path) => {
    const result = metadataFormSchema.safeParse({ ...form, ...changes });
    expect(result.error?.issues[0]?.path).toEqual([path]);
  });
});

describe('timeline pages', () => {
  const page = (date: string, id: string): TimelineDto => ({
    days: [{ date, count: 2, photos: [photo({ id })] }],
    index: [],
    undatedCount: 0,
    pagination: { page: 1, limit: 1, total: 2, pages: 2 },
  });

  it('joins a day that was split between pages', () => {
    const months = toMonths([
      page('2025-12-10', 'a'),
      page('2025-12-10', 'b'),
      page('2025-11-01', 'c'),
    ]);
    expect(months.map(({ month }) => month)).toEqual(['2025-12', '2025-11']);
    expect(months[0]?.days).toHaveLength(1);
    expect(months[0]?.days[0]?.photos.map(({ id }) => id)).toEqual(['a', 'b']);
  });
});

describe('formatting', () => {
  it('formats ranges, months and coordinates', () => {
    expect(formatRange('2025-12-10', '2025-12-12')).toBe('10–12 December 2025');
    expect(formatRange(null, null)).toBe('No dates yet');
    expect(monthRange('2024-02')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(formatCoordinates({ latitude: -33.8568, longitude: 0 })).toBe('33.8568° S, 0.0000° E');
  });
});
