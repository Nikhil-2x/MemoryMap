import { describe, expect, it } from 'vitest';
import { distanceKm, isValidCoordinates } from '../../src/services/geo.service';

const mumbai = { latitude: 19.076, longitude: 72.8777 };
const delhi = { latitude: 28.6139, longitude: 77.209 };

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    expect(distanceKm(mumbai, mumbai)).toBe(0);
  });

  it('matches known distances', () => {
    // One degree of longitude on the equator is 2πR / 360.
    expect(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })).toBeCloseTo(
      111.195,
      2,
    );
    expect(Math.abs(distanceKm(mumbai, delhi) - 1148)).toBeLessThan(10);
  });

  it('is symmetric and takes the short way across the antimeridian', () => {
    expect(distanceKm(mumbai, delhi)).toBeCloseTo(distanceKm(delhi, mumbai), 9);
    const crossing = distanceKm(
      { latitude: 0, longitude: 179.5 },
      { latitude: 0, longitude: -179.5 },
    );
    expect(crossing).toBeCloseTo(111.195, 2);
  });

  it('stays finite for antipodal points', () => {
    const half = distanceKm({ latitude: 90, longitude: 0 }, { latitude: -90, longitude: 0 });
    expect(half).toBeCloseTo(20015.1, 0);
  });

  it('rejects coordinates outside the valid range', () => {
    expect(() => distanceKm(mumbai, { latitude: 91, longitude: 0 })).toThrow(RangeError);
    expect(() => distanceKm({ latitude: Number.NaN, longitude: 0 }, delhi)).toThrow(RangeError);
  });
});

describe('isValidCoordinates', () => {
  it('accepts zero and the exact limits', () => {
    expect(isValidCoordinates({ latitude: 0, longitude: 0 })).toBe(true);
    expect(isValidCoordinates({ latitude: -90, longitude: 180 })).toBe(true);
  });

  it('rejects missing values', () => {
    expect(isValidCoordinates({ latitude: 10 })).toBe(false);
  });
});
