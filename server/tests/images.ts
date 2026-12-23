import sharp from 'sharp';

export interface TestImageOptions {
  format?: 'jpeg' | 'png' | 'webp' | 'gif' | 'tiff';
  width?: number;
  height?: number;
  /** Vary the colour to get different bytes. */
  color?: string;
  /** EXIF format: "YYYY:MM:DD HH:MM:SS". */
  takenAt?: string;
  offset?: string;
  gps?: { latitude: number; longitude: number };
  orientation?: number;
  make?: string;
  model?: string;
}

const toDms = (value: number): string => {
  const total = Math.round(Math.abs(value) * 3600 * 100);
  const degrees = Math.floor(total / 360_000);
  const minutes = Math.floor((total % 360_000) / 6000);
  return `${degrees}/1 ${minutes}/1 ${total % 6000}/100`;
};

/** Generates a small image with known EXIF values. No photographs are stored in the repository. */
export async function createTestImage(options: TestImageOptions = {}): Promise<Buffer> {
  const { format = 'jpeg', width = 120, height = 80, color = '#356859', takenAt, gps } = options;
  let image = sharp({ create: { width, height, channels: 3, background: color } });
  const exif = {
    IFD0: {
      ...(options.make && { Make: options.make }),
      ...(options.model && { Model: options.model }),
    },
    IFD2: {
      ...(takenAt && { DateTimeOriginal: takenAt }),
      ...(options.offset && { OffsetTimeOriginal: options.offset }),
    },
    IFD3: {
      ...(gps && {
        GPSLatitudeRef: gps.latitude < 0 ? 'S' : 'N',
        GPSLatitude: toDms(gps.latitude),
        GPSLongitudeRef: gps.longitude < 0 ? 'W' : 'E',
        GPSLongitude: toDms(gps.longitude),
      }),
    },
  };
  if (Object.values(exif).some((group) => Object.keys(group).length > 0))
    image = image.withExif(exif);
  if (options.orientation) image = image.withMetadata({ orientation: options.orientation });
  return image.toFormat(format).toBuffer();
}
