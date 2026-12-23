import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env';
import { fingerprint } from '../../src/services/duplicate.service';
import { detectMimeType, processImage } from '../../src/services/image.service';
import { cleanFilename } from '../../src/services/photo.service';
import { TaskLimiter } from '../../src/utils/taskLimiter';
import sharp from 'sharp';
import { createTestImage } from '../images';

describe('fingerprint', () => {
  it('matches the published SHA-256 test vector', () => {
    expect(fingerprint(Buffer.from('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('is equal for identical bytes and different after a one-byte change', () => {
    const original = Buffer.from([1, 2, 3, 4]);
    expect(fingerprint(Buffer.from(original))).toBe(fingerprint(original));
    expect(fingerprint(Buffer.from([1, 2, 3, 5]))).not.toBe(fingerprint(original));
  });
});

describe('image processing', () => {
  it('detects formats from content', async () => {
    expect(detectMimeType(await createTestImage({ format: 'jpeg' }))).toBe('image/jpeg');
    expect(detectMimeType(await createTestImage({ format: 'png' }))).toBe('image/png');
    expect(detectMimeType(await createTestImage({ format: 'webp' }))).toBe('image/webp');
    expect(detectMimeType(await createTestImage({ format: 'gif' }))).toBeNull();
    expect(detectMimeType(Buffer.alloc(0))).toBeNull();
  });

  it('applies the EXIF orientation to dimensions and previews', async () => {
    const image = await processImage(
      await createTestImage({ width: 120, height: 80, orientation: 6 }),
    );
    expect([image.width, image.height]).toEqual([80, 120]);
    const preview = await sharp(image.preview).metadata();
    expect([preview.width, preview.height]).toEqual([80, 120]);
  });

  it('strips all metadata, including GPS, from stored images', async () => {
    const image = await processImage(
      await createTestImage({ gps: { latitude: 15.5, longitude: 73.8 }, make: 'Demo' }),
    );
    expect(image.exifBlock).toBeDefined();
    for (const output of [image.preview, image.thumbnail]) {
      const metadata = await sharp(output).metadata();
      expect(metadata.format).toBe('webp');
      expect(metadata.exif).toBeUndefined();
    }
  });

  it('bounds the size of previews and thumbnails', async () => {
    const image = await processImage(await createTestImage({ width: 3000, height: 1500 }));
    expect((await sharp(image.preview).metadata()).width).toBe(1600);
    expect((await sharp(image.thumbnail).metadata()).width).toBe(480);
  });
});

describe('cleanFilename', () => {
  it('drops directories and control characters', () => {
    expect(cleanFilename('../../etc/beach\u0000.jpg')).toBe('beach.jpg');
    expect(cleanFilename('C:\\photos\\goa.png')).toBe('goa.png');
    expect(cleanFilename('')).toBe('photo');
  });
});

describe('TaskLimiter', () => {
  it('never exceeds its concurrency and refuses work beyond the queue', async () => {
    const limiter = new TaskLimiter(2, 2);
    let active = 0;
    let peak = 0;
    const task = async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 10));
      active -= 1;
    };
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => limiter.run(task)));
    expect(peak).toBe(2);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
  });

  it('releases its slot when a task fails', async () => {
    const limiter = new TaskLimiter(1, 0);
    await expect(limiter.run(() => Promise.reject(new Error('failed')))).rejects.toThrow('failed');
    await expect(limiter.run(() => Promise.resolve('ok'))).resolves.toBe('ok');
  });
});

describe('parseEnv', () => {
  const valid = { MONGODB_URI: 'mongodb://127.0.0.1/test', JWT_SECRET: 'x'.repeat(32) };

  it('applies documented defaults', () => {
    expect(parseEnv(valid)).toMatchObject({ PORT: 5050, MAX_UPLOAD_BYTES: 10_485_760 });
  });

  it('names every problem without printing the values', () => {
    expect(() => parseEnv({ MONGODB_URI: 'nope', JWT_SECRET: 'short-secret' })).toThrow(
      /MONGODB_URI[\s\S]*JWT_SECRET/,
    );
    expect(() => parseEnv({ ...valid, JWT_SECRET: 'short-secret' })).not.toThrow(/short-secret/);
  });
});
