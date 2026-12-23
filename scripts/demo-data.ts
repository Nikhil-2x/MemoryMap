import sharp from 'sharp';
import { drawScene, type SceneKind, type SceneOptions } from './scenes';

export interface DemoPhoto {
  filename: string;
  scene: SceneOptions;
  /** EXIF values written into the file. Absent values are genuinely absent. */
  takenAt?: string;
  offset?: string;
  gps?: [latitude: number, longitude: number];
  format?: 'jpeg' | 'png' | 'webp';
  portrait?: boolean;
  /** What a user might have typed afterwards. Not stored in the file. */
  title?: string;
  label?: string;
  favourite?: boolean;
}

interface Trip {
  slug: string;
  kind: SceneKind;
  label: string;
  photos: [
    takenAt: string,
    latitude: number,
    longitude: number,
    light: SceneOptions['light'],
    title: string,
  ][];
}

const TRIPS: Trip[] = [
  {
    slug: 'goa',
    kind: 'beach',
    label: 'Goa',
    photos: [
      ['2025:12:10 17:52:00', 15.5553, 73.7517, 'dusk', 'First evening by the sea'],
      ['2025:12:11 06:41:00', 15.5439, 73.7553, 'dawn', 'Morning swim'],
      ['2025:12:11 12:20:00', 15.4989, 73.8278, 'day', 'Along the river'],
      ['2025:12:11 18:04:00', 15.4926, 73.7737, 'dusk', 'Sunset at the headland'],
      ['2025:12:12 10:15:00', 15.2736, 73.9581, 'day', 'Palms down south'],
      ['2025:12:12 21:30:00', 15.2766, 73.9169, 'night', 'Last night'],
    ],
  },
  {
    slug: 'mumbai',
    kind: 'skyline',
    label: 'Mumbai',
    photos: [
      ['2025:12:18 08:10:00', 18.922, 72.8347, 'day', 'Harbour in the morning'],
      ['2025:12:18 18:22:00', 18.9438, 72.8231, 'dusk', 'Evening promenade'],
      ['2025:12:18 21:05:00', 18.9322, 72.8264, 'night', 'City lights'],
      ['2025:12:19 19:40:00', 19.0454, 72.8205, 'night', 'Across the bay'],
    ],
  },
  {
    slug: 'jaipur',
    kind: 'fort',
    label: 'Jaipur',
    photos: [
      ['2025:02:14 09:30:00', 26.9855, 75.8513, 'day', 'Fort on the hill'],
      ['2025:02:14 16:45:00', 26.9239, 75.8267, 'dusk', 'Old city walls'],
      ['2025:02:15 07:05:00', 26.9535, 75.8462, 'dawn', 'Before the crowds'],
      ['2025:02:15 20:10:00', 26.9124, 75.7873, 'night', 'Lit up at night'],
    ],
  },
  {
    slug: 'manali',
    kind: 'mountains',
    label: 'Manali',
    photos: [
      ['2024:05:21 06:15:00', 32.2432, 77.1892, 'dawn', 'First light on the peaks'],
      ['2024:05:21 13:00:00', 32.3166, 77.1571, 'day', 'Up the valley'],
      ['2024:05:22 11:25:00', 32.2571, 77.1734, 'day', 'Pine forest walk'],
      ['2024:05:23 19:10:00', 32.2396, 77.1887, 'dusk', 'Evening from the balcony'],
      ['2024:05:23 22:40:00', 32.2396, 77.1887, 'night', 'More stars than sky'],
    ],
  },
  {
    slug: 'delhi',
    kind: 'arch',
    label: 'Delhi',
    photos: [
      ['2024:11:02 07:20:00', 28.6129, 77.2295, 'dawn', 'Empty avenue'],
      ['2024:11:02 17:15:00', 28.6143, 77.1995, 'dusk', 'Golden hour'],
      ['2024:11:03 11:40:00', 28.5933, 77.2507, 'day', 'Garden tomb'],
    ],
  },
];

const FAVOURITES = new Set(['demo-goa-04.jpg', 'demo-manali-01.jpg', 'demo-jaipur-03.jpg']);

const locatedPhotos: DemoPhoto[] = TRIPS.flatMap((trip, tripIndex) =>
  trip.photos.map(([takenAt, latitude, longitude, light, title], index): DemoPhoto => {
    const filename = `demo-${trip.slug}-${String(index + 1).padStart(2, '0')}.jpg`;
    return {
      filename,
      scene: { kind: trip.kind, seed: tripIndex * 20 + index + 1, light },
      takenAt,
      offset: '+05:30',
      gps: [latitude, longitude],
      portrait: index % 4 === 2,
      title,
      label: trip.label,
      favourite: FAVOURITES.has(filename),
    };
  }),
);

/** Photographs as they arrive from messaging apps: some or all details are gone. */
const incompletePhotos: DemoPhoto[] = [
  {
    filename: 'demo-no-gps-01.webp',
    format: 'webp',
    scene: { kind: 'beach', seed: 201, light: 'day' },
    takenAt: '2025:08:15 11:00:00',
  },
  {
    filename: 'demo-no-gps-02.webp',
    format: 'webp',
    scene: { kind: 'beach', seed: 202, light: 'dusk' },
    takenAt: '2025:08:15 18:30:00',
  },
  {
    filename: 'demo-no-date-01.jpg',
    scene: { kind: 'skyline', seed: 203, light: 'dusk' },
    gps: [19.076, 72.8777],
  },
  {
    filename: 'demo-forwarded-01.png',
    format: 'png',
    scene: { kind: 'mountains', seed: 204, light: 'day' },
  },
  { filename: 'demo-forwarded-02.jpg', scene: { kind: 'arch', seed: 205, light: 'night' } },
  // The camera clock was never set, so this valid EXIF date needs a manual correction.
  {
    filename: 'demo-wrong-clock.jpg',
    scene: { kind: 'fort', seed: 206, light: 'day' },
    takenAt: '2000:01:01 00:00:00',
    gps: [26.9855, 75.8513],
  },
];

export const DEMO_PHOTOS = [...locatedPhotos, ...incompletePhotos];

const toDms = (value: number): string => {
  const total = Math.round(Math.abs(value) * 360_000);
  return `${Math.floor(total / 360_000)}/1 ${Math.floor((total % 360_000) / 6000)}/1 ${total % 6000}/100`;
};

/** Renders the scene with light film grain and writes the listed EXIF values into it. */
export async function renderDemoPhoto(photo: DemoPhoto): Promise<Buffer> {
  const { gps, takenAt, format = 'jpeg' } = photo;
  const [width, height] = photo.portrait ? [900, 1200] : [1600, 1200];
  const grain = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: '#808080',
      noise: { type: 'gaussian', mean: 128, sigma: 9 },
    },
  })
    .png()
    .toBuffer();
  const image = sharp(Buffer.from(drawScene(photo.scene)))
    .resize({ width, height, fit: 'cover' })
    .composite([{ input: grain, blend: 'soft-light' }])
    .withExif({
      IFD0: {
        ImageDescription: 'MemoryMap demonstration image, generated by code',
        Make: 'MemoryMap',
        Model: 'Demo Generator',
      },
      IFD2: {
        ...(takenAt && { DateTimeOriginal: takenAt }),
        ...(photo.offset && { OffsetTimeOriginal: photo.offset }),
      },
      IFD3: {
        ...(gps && {
          GPSLatitudeRef: gps[0] < 0 ? 'S' : 'N',
          GPSLatitude: toDms(gps[0]),
          GPSLongitudeRef: gps[1] < 0 ? 'W' : 'E',
          GPSLongitude: toDms(gps[1]),
        }),
      },
    });
  return image.toFormat(format, { quality: 88 }).toBuffer();
}
