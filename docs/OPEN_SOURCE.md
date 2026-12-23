# Open-source software

Licences were read from the installed packages on 23 December 2026. For the three main integrations the
upstream repository was checked too.

## Main integrations

### Exifr 7.1.3 (MIT)

- **Repository:** https://github.com/MikeKovarik/exifr. Copyright (c) 2020 Mike Kovařík, Mutiny.cz
- **Purpose:** reading EXIF.
- **How it is used:** `extractMetadata` in `server/src/services/metadata.service.ts` asks for eight tags
  only, with date conversion turned off.
- **Our own work:** normalising dates without inventing a timezone, validating coordinates, recording
  sources, treating damaged EXIF as missing, and supporting WebP by passing in the EXIF block that Sharp
  extracts.

### MapLibre GL JS 6.23.1 (BSD-3-Clause)

- **Repository:** https://github.com/maplibre/maplibre-gl-js. Copyright (c) 2023, MapLibre contributors.
  GitHub does not detect the licence automatically because the file contains several notices. The
  package declares BSD-3-Clause.
- **Purpose:** the interactive maps.
- **How it is used:** `client/src/components/map/`. MapLibre renders the map and clusters points in its
  worker.
- **Our own work:** photographs as accessible HTML markers, clusters drawn as stacks of prints,
  selection shared with the list, choosing a location by click or drag, and fallbacks for a missing
  style, failing tiles or no WebGL.

### Sharp 0.35.6 (Apache-2.0)

- **Repository:** https://github.com/lovell/sharp
- **Purpose:** decoding, orientation, previews and metadata removal.
- **How it is used:** `server/src/services/image.service.ts`.
- **Our own work:** format detection from leading bytes, pixel and output-size limits, stepping quality
  down to fit, and a bounded work queue.
- **Note:** the prebuilt binaries include libvips under LGPL-3.0-or-later. They are used unmodified as
  separate packages installed by npm.

### Turf.js

Not used. One distance function was needed, and a tested haversine is smaller than the dependency.

## Map data

The default style is Positron from [OpenFreeMap](https://openfreemap.org), which needs no key. Its data
comes from OpenMapTiles and OpenStreetMap, whose contributors must be credited. The map always shows
that credit, and it must not be removed.

OpenFreeMap is a free public service without a guarantee of availability. For production, review its
terms, host tiles yourself or choose a provider with a service agreement. `VITE_MAP_STYLE_URL` changes
the style and the Content Security Policy together, provided that the style, tiles, fonts and icons
share one origin. MapLibre's demonstration style also works but is not meant for production.

## Runtime dependencies

| Package                                                                        | Version | Licence |
| ------------------------------------------------------------------------------ | ------- | ------- |
| [react](https://github.com/react/react), react-dom                             | 19.3.1  | MIT     |
| [react-router-dom](https://github.com/remix-run/react-router)                  | 7.18.8  | MIT     |
| [@tanstack/react-query](https://github.com/TanStack/query)                     | 5.108.9 | MIT     |
| [react-hook-form](https://github.com/react-hook-form/react-hook-form)          | 7.94.0  | MIT     |
| [zod](https://github.com/colinhacks/zod)                                       | 4.6.7   | MIT     |
| [recharts](https://github.com/recharts/recharts)                               | 3.11.3  | MIT     |
| [lucide-react](https://github.com/lucide-icons/lucide)                         | 1.96.0  | ISC     |
| [Schibsted Grotesk, by Fontsource](https://github.com/fontsource/font-files)   | 5.3.1   | OFL-1.1 |
| [express](https://github.com/expressjs/express)                                | 5.3.0   | MIT     |
| [mongoose](https://github.com/Automattic/mongoose)                             | 9.13.6  | MIT     |
| [multer](https://github.com/expressjs/multer)                                  | 2.5.0   | MIT     |
| [bcrypt](https://github.com/kelektiv/node.bcrypt.js)                           | 6.0.0   | MIT     |
| [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken)                     | 9.0.3   | MIT     |
| [helmet](https://github.com/helmetjs/helmet)                                   | 9.0.0   | MIT     |
| [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) | 8.7.6   | MIT     |
| [cookie-parser](https://github.com/expressjs/cookie-parser)                    | 1.4.7   | MIT     |

## Development tools

MIT: Vite 8.4.5, Vitest 5.1.2, Tailwind CSS 4.3.5, Supertest 7.3.2, React Testing Library 16.3.3,
mongodb-memory-server 12.1.0, tsup 9.0.0, tsx 4.23.16, ESLint 10.17.0, Prettier 3.10.3, concurrently
10.1.0. Apache-2.0: TypeScript 6.0.3, playwright-core 1.66.1. MPL-2.0: axe-core 4.14.1.

TypeScript stays on 6.0 because typescript-eslint 8.77 supports versions below 6.1 only.

## Demonstration images

Drawn by `scripts/scenes.ts`. No third-party images are included.
