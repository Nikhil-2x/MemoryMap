import type { SupportedMimeType } from '@memorymap/shared';
import sharp from 'sharp';
import { AppError } from '../utils/errors';
import { TaskLimiter } from '../utils/taskLimiter';

const MAX_INPUT_PIXELS = 50_000_000;
const PREVIEW = { edge: 1600, maxBytes: 1_500_000 };
const THUMBNAIL = { edge: 480, maxBytes: 150_000 };
const QUALITY_STEPS = [80, 65, 50, 35];
export const OUTPUT_MIME_TYPE = 'image/webp';

export interface ProcessedImage {
  mimeType: SupportedMimeType;
  /** Dimensions as displayed, after applying the EXIF orientation. */
  width: number;
  height: number;
  exifBlock: Buffer | undefined;
  preview: Buffer;
  thumbnail: Buffer;
}

const limiter = new TaskLimiter(2, 20);

/** Identifies the format from leading bytes. Names and declared types are not trusted. */
export function detectMimeType(bytes: Buffer): SupportedMimeType | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  const isRiff = bytes.subarray(0, 4).toString('latin1') === 'RIFF';
  return isRiff && bytes.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : null;
}

/** Sharp drops all metadata unless asked to keep it, so outputs carry no EXIF or GPS. */
async function renderWebp(source: Buffer, edge: number, maxBytes: number): Promise<Buffer> {
  for (const quality of QUALITY_STEPS) {
    const output = await sharp(source, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' })
      .autoOrient()
      .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    if (output.length <= maxBytes) return output;
  }
  throw new AppError(413, 'PREVIEW_TOO_LARGE', 'This image is too detailed to store as a preview');
}

async function decode(source: Buffer, mimeType: SupportedMimeType): Promise<ProcessedImage> {
  try {
    const metadata = await sharp(source, { limitInputPixels: false }).metadata();
    if (metadata.width * metadata.height > MAX_INPUT_PIXELS) {
      throw new AppError(413, 'IMAGE_DIMENSIONS_TOO_LARGE', 'Images can be at most 50 megapixels');
    }
    if (`image/${metadata.format}` !== mimeType) {
      throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Upload a JPEG, PNG or WebP image');
    }
    const preview = await renderWebp(source, PREVIEW.edge, PREVIEW.maxBytes);
    const thumbnail = await renderWebp(preview, THUMBNAIL.edge, THUMBNAIL.maxBytes);
    return {
      mimeType,
      width: metadata.autoOrient.width,
      height: metadata.autoOrient.height,
      exifBlock: metadata.exif,
      preview,
      thumbnail,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, 'CORRUPT_IMAGE', 'This image is damaged and could not be read');
  }
}

/** Fully decodes the image, which is also what proves the file is valid. */
export async function processImage(source: Buffer): Promise<ProcessedImage> {
  const mimeType = detectMimeType(source);
  if (!mimeType) {
    throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Upload a JPEG, PNG or WebP image');
  }
  return limiter.run(() => decode(source, mimeType));
}
