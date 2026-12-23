import { GROUPING_DEFAULTS } from '@memorymap/shared';
import { describe, expect, it } from 'vitest';
import {
  formatDateRange,
  groupPhotos,
  type GroupablePhoto,
} from '../../src/services/grouping.service';

const GOA = { latitude: 15.2993, longitude: 74.124 };
const MUMBAI = { latitude: 19.076, longitude: 72.8777 };

/** `when` is "YYYY-MM-DD" or "YYYY-MM-DD HH:mm:ss". */
function photo(
  id: string,
  when: string | null,
  coordinates: GroupablePhoto['coordinates'] = GOA,
  label: string | null = null,
): GroupablePhoto {
  const [localDate = null, localTime = null] = when?.split(' ') ?? [];
  return { id, localDate, localTime, coordinates, locationLabel: label };
}

const group = (photos: GroupablePhoto[]) => groupPhotos(photos, GROUPING_DEFAULTS);
const idsOf = (photos: GroupablePhoto[]) => group(photos).map((item) => item.photoIds);

describe('groupPhotos', () => {
  it('separates the Goa and Mumbai trips from the specification', () => {
    const groups = group([
      photo('a', '2025-12-10 09:00:00', GOA, 'Goa'),
      photo('b', '2025-12-11 10:00:00', { latitude: 15.35, longitude: 74.1 }, 'Goa'),
      photo('c', '2025-12-12 18:00:00', GOA),
      photo('d', '2025-12-18 08:00:00', MUMBAI, 'Mumbai'),
      photo('e', '2025-12-19 20:00:00', MUMBAI),
    ]);
    expect(groups.map((item) => item.photoIds)).toEqual([
      ['a', 'b', 'c'],
      ['d', 'e'],
    ]);
    expect(groups[0]).toMatchObject({
      kind: 'place-and-time',
      startDate: '2025-12-10',
      endDate: '2025-12-12',
      suggestedTitle: 'Goa, 10–12 December 2025',
    });
    expect(groups[0]?.reason).toBe(
      "Grouped because 3 photographs were captured within 3 calendar days and within 7 km of the group's first photograph.",
    );
  });

  it('starts a new group when the place changes, even within minutes', () => {
    expect(
      idsOf([photo('a', '2025-12-10 09:00:00'), photo('b', '2025-12-10 09:05:00', MUMBAI)]),
    ).toEqual([['a'], ['b']]);
  });

  it('includes a gap of exactly 48 hours and excludes one second more', () => {
    expect(
      idsOf([photo('a', '2025-12-10 09:00:00'), photo('b', '2025-12-12 09:00:00')]),
    ).toHaveLength(1);
    expect(
      idsOf([photo('a', '2025-12-10 09:00:00'), photo('b', '2025-12-12 09:00:01')]),
    ).toHaveLength(2);
  });

  it('applies the distance threshold on both sides of 50 km', () => {
    // One degree of latitude is about 111.195 km.
    const north = (km: number) => ({
      latitude: GOA.latitude + km / 111.195,
      longitude: GOA.longitude,
    });
    expect(idsOf([photo('a', '2025-12-10'), photo('b', '2025-12-10', north(49.9))])).toHaveLength(
      1,
    );
    expect(idsOf([photo('a', '2025-12-10'), photo('b', '2025-12-10', north(50.1))])).toHaveLength(
      2,
    );
  });

  it('limits an event to seven calendar days', () => {
    const daily = Array.from({ length: 9 }, (_, index) =>
      photo(`p${index}`, `2025-12-0${index + 1} 12:00:00`),
    );
    expect(idsOf(daily).map((ids) => ids.length)).toEqual([7, 2]);
  });

  it('does not chain a moving journey into one group', () => {
    // Each step is 40 km from the previous one, but the third is 80 km from the anchor.
    const step = (n: number) => ({
      latitude: GOA.latitude + (n * 40) / 111.195,
      longitude: GOA.longitude,
    });
    const journey = [0, 1, 2, 3].map((n) => photo(`p${n}`, `2025-12-10 1${n}:00:00`, step(n)));
    expect(idsOf(journey)).toEqual([
      ['p0', 'p1'],
      ['p2', 'p3'],
    ]);
  });

  it('groups photographs without GPS separately and says so', () => {
    const groups = group([
      photo('a', '2025-12-10 09:00:00'),
      photo('b', '2025-12-10 10:00:00', null),
      photo('c', '2025-12-10 11:00:00'),
      photo('d', '2025-12-10 12:00:00', null),
    ]);
    expect(groups.map((item) => [item.kind, item.photoIds])).toEqual([
      ['place-and-time', ['a', 'c']],
      ['time-only', ['b', 'd']],
    ]);
    expect(groups[1]?.maxDistanceKm).toBeNull();
    expect(groups[1]?.reason).toContain('None of them has a location');
  });

  it('leaves out undated photographs and repeated ids', () => {
    expect(idsOf([photo('a', '2025-12-10'), photo('a', '2025-12-10'), photo('b', null)])).toEqual([
      ['a'],
    ]);
  });

  it('treats a photograph at 0, 0 as located', () => {
    expect(group([photo('a', '2025-12-10', { latitude: 0, longitude: 0 })])[0]?.kind).toBe(
      'place-and-time',
    );
  });

  it('gives the same result for any input order, including tied times', () => {
    const photos = [
      photo('c', '2025-12-10 09:00:00'),
      photo('a', '2025-12-10 09:00:00'),
      photo('b', '2025-12-10 09:00:00', null),
      photo('d', '2025-12-18 09:00:00', MUMBAI),
    ];
    const expected = group(photos);
    expect(group([...photos].reverse())).toEqual(expected);
    expect(expected[0]?.photoIds).toEqual(['a', 'c']);
  });

  it('handles an empty collection', () => {
    expect(group([])).toEqual([]);
  });
});

describe('formatDateRange', () => {
  it.each([
    ['2025-12-10', '2025-12-10', '10 December 2025'],
    ['2025-12-10', '2025-12-12', '10–12 December 2025'],
    ['2025-11-30', '2025-12-02', '30 November – 2 December 2025'],
    ['2025-12-30', '2026-01-02', '30 December 2025 – 2 January 2026'],
  ])('formats %s to %s', (start, end, expected) => {
    expect(formatDateRange(start, end)).toBe(expected);
  });
});
