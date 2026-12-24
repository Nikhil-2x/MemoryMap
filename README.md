# MemoryMap

**Every photograph has a story. Discover yours on a map.**

MemoryMap reads the date and place stored inside your photographs, puts them on a private map and
timeline, and suggests which ones belong to the same trip.

![Overview page with a memory map, recent photographs and items needing review](docs/screenshots/overview.png)

## Problem statement

Phones and cameras record when and where most photographs were taken, but a folder of files hides it.
Finding "that evening in Goa" means scrolling through filenames. Photographs forwarded through messaging
apps often lose the information altogether, and few tools say clearly what is known and what is guessed.

## Solution

- Extract the capture date and GPS position on upload, and show where each value came from.
- Offer the same collection as a map, a timeline and a gallery.
- Suggest memories by time and distance, with a reason for each. Nothing is saved until you accept it.
- Collect incomplete photographs on one page where details can be added by hand. Never guess them.

## Core features

- **Accounts:** registration, sign-in and strict separation between users.
- **Upload:** up to 10 JPEG, PNG or WebP files at a time, with progress, separate results and retry.
- **Metadata:** EXIF date, UTC offset, GPS and camera. Values are marked as EXIF, manual or missing.
- **Duplicates:** identical files are refused, even when uploaded at the same moment.
- **Memory map:** clustered photograph markers, a linked list, and date and memory filters.
- **Timeline:** photographs by day, with a jump list by month.
- **Memories:** suggestions with adjustable thresholds; create, rename, extend, merge and delete.
- **Needs review:** find missing dates or places, and set a location on a map.
- **Gallery:** search, filter, sort, favourites, titles and notes.
- **Analytics:** photographs per month, metadata completeness and most used place names.
- **Privacy:** GPS can be discarded per upload or by default. Originals are not kept.

## Technology stack

| Part        | Role in this project                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------- |
| **MongoDB** | Stores users, photographs with their previews, and memories. A unique index prevents duplicates |
| **Express** | REST API: authentication, uploads, image processing, grouping and access control                |
| **React**   | The interface, with TanStack Query for server data and React Hook Form for forms                |
| **Node.js** | Runs the API, image processing, scripts and tests                                               |

Also TypeScript throughout, Vite, Tailwind CSS, Mongoose, Zod, Recharts and Vitest.

## Architecture

```mermaid
flowchart LR
  React[React client] -->|REST and session cookie| API[Express API]
  React -->|tile requests| Tiles[(OpenFreeMap)]
  API --> Services
  Services --> Sharp[Sharp: decode and preview]
  Services --> Exifr[Exifr: metadata]
  Services --> Mongo[(MongoDB)]
```

A request passes through security headers, rate limits and authentication. A controller then validates it
with a Zod schema shared with the client and calls one service. Services hold all business logic, and
one error handler writes every failure. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Database design

| Collection | Holds                                                                                 |
| ---------- | ------------------------------------------------------------------------------------- |
| `users`    | Name, email, password hash, GPS preference                                            |
| `photos`   | Owner, SHA-256 hash, local capture date and time, GeoJSON location, sources, previews |
| `memories` | Owner, title, photograph references, derived dates and cover                          |

Fields, indexes and integrity rules are in [docs/DATABASE.md](docs/DATABASE.md).

## Open-source integrations

| Library                                                      | Licence      | Use                                                |
| ------------------------------------------------------------ | ------------ | -------------------------------------------------- |
| [Exifr](https://github.com/MikeKovarik/exifr)                | MIT          | Reads EXIF tags on the server                      |
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) | BSD-3-Clause | Draws the maps and clusters points                 |
| [Sharp](https://github.com/lovell/sharp)                     | Apache-2.0   | Decodes images, creates previews, removes metadata |

Map tiles come from [OpenFreeMap](https://openfreemap.org), with data from OpenMapTiles and
OpenStreetMap contributors. [docs/OPEN_SOURCE.md](docs/OPEN_SOURCE.md) lists every dependency and explains
what was written for this project.

## Key engineering decisions

- **MERN.** Photograph metadata is irregular, which suits documents, and MongoDB supports GeoJSON. One
  language allows one set of validation schemas for both sides.
- **Exifr** reads only the tags requested. Its date conversion is off because it would apply the server's
  timezone to the photograph.
- **MapLibre** is open source and needs no key or paid account.
- **Metadata is read on the server,** so the stored values do not depend on what a client claims.
- **SHA-256 plus a unique index** detects exact copies. Only the index is safe against simultaneous uploads.
- **Deterministic grouping.** Each suggestion can be explained and tested. It is a heuristic, not AI.
- **Previews, not originals.** Less private data to protect and no paid storage. MemoryMap is therefore
  not a backup.
- **Local dates stay local.** A UTC time is stored only when the photograph contains an offset.

## Installation

Requires [Node.js](https://nodejs.org) 22.13 or later (or 24) and Git. It works on Windows without WSL,
and MongoDB does not have to be installed.

In PowerShell, from the project folder:

```powershell
npm ci
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

On macOS or Linux, use `cp .env.example .env` for the second step. Paste the generated value after
`JWT_SECRET=` in `.env`.

## Environment variables

| Variable              | Default                                                 | Purpose                                                   |
| --------------------- | ------------------------------------------------------- | --------------------------------------------------------- |
| `JWT_SECRET`          | None, required                                          | Signs sessions; at least 32 characters                    |
| `MONGODB_URI`         | `mongodb://127.0.0.1:27017/memorymap` in `.env.example` | Database address                                          |
| `PORT`                | `5050`                                                  | API port                                                  |
| `APP_ORIGIN`          | `http://localhost:5173`                                 | Address users open. Cookies are `Secure` when it is https |
| `SESSION_DAYS`        | `7`                                                     | Session length                                            |
| `MAX_UPLOAD_BYTES`    | `10485760`                                              | Size limit per image                                      |
| `MAX_PHOTOS_PER_USER` | `2000`                                                  | Photographs per account                                   |
| `TRUST_PROXY_HOPS`    | `0`                                                     | Reverse proxies in front of the server                    |
| `VITE_MAP_STYLE_URL`  | OpenFreeMap Positron                                    | Map style                                                 |
| `NODE_ENV`            | `development`                                           | `production` when deployed                                |

## Running the project

Start a database in one terminal and leave it running. Choose one:

```powershell
npm run db:dev         # downloads MongoDB on first use, then runs it
docker compose up      # or use Docker
```

Alternatively, point `MONGODB_URI` at an existing server. In a second terminal:

```powershell
npm run seed           # optional demo data
npm run dev
```

Open http://localhost:5173.

For a production build, set `APP_ORIGIN=http://localhost:5050` in `.env`, then run `npm run build` and
`npm start`, and open that address. Express serves the interface as well.

## Demo data

`npm run seed` creates a demo account with 28 illustrated photographs and 2 memories:

- Email: `demo@memorymap.example`
- Password: `memorymap-demo-1`

The images are drawn by code and their positions are public landmarks. They go through the real upload
process, including the duplicate check. Running the command again replaces only this account. The script
refuses to run in production, or on a remote database without explicit permission.

`npm run demo:assets` writes files to `demo-assets/` for trying uploads by hand, including one without GPS
and one identical copy.

## Screenshots

| Memory map                                                                              | Timeline                                                                            |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![Photograph markers on a map beside a list](docs/screenshots/memory-map-selection.png) | ![Photographs grouped by day](docs/screenshots/timeline.png)                        |
| **Uploader**                                                                            | **Suggestions**                                                                     |
| ![Upload dialog with files queued](docs/screenshots/uploader.png)                       | ![Suggested memories with reasons](docs/screenshots/memory-suggestions.png)         |
| **Metadata review**                                                                     | **Photograph details**                                                              |
| ![Editor with a map for choosing a location](docs/screenshots/metadata-editor.png)      | ![A photograph with its date, place and sources](docs/screenshots/photo-detail.png) |

More, including mobile layouts, are in [docs/screenshots](docs/screenshots).

## API overview

All routes start with `/api/v1`.

| Area        | Routes                                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account     | `POST /auth/register`, `/auth/login`, `/auth/logout`; `GET` and `PATCH /auth/me`                                                                    |
| Photographs | `POST` and `GET /photos`; `GET`, `PATCH`, `DELETE /photos/:id`; `PATCH /photos/:id/metadata`, `/favourite`; `GET /photos/:id/thumbnail`, `/preview` |
| Views       | `GET /map/photos`, `/timeline`, `/analytics/overview`                                                                                               |
| Memories    | `POST` and `GET /memories`; `GET /memories/suggestions`; `POST /memories/merge`; `GET`, `PATCH`, `DELETE /memories/:id`                             |
| Health      | `GET /health`                                                                                                                                       |

Bodies, responses and error codes are in [docs/API.md](docs/API.md).

## Testing

| Suite                          | Command                    | Latest result          |
| ------------------------------ | -------------------------- | ---------------------- |
| Server unit                    | `npm run test:unit`        | 67 passed              |
| Client                         | `npm run test:unit`        | 26 passed              |
| API integration, real MongoDB  | `npm run test:integration` | 51 passed              |
| Browser workflows, running app | `npm run verify:workflows` | 9 passed (23 December) |

The first three results are from 24 December 2026. The browser workflows were last run on 23 December,
before the two Code0 fixes. All ran on Windows 11 with Node.js 24. `npm test` runs the first three. The
GitHub Actions workflow runs the same checks, and passed on 24 December 2026. Coverage was not measured.
Scope, bugs found and gaps are in [docs/TESTING.md](docs/TESTING.md).

## Code0 development experience

The [Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) was used for three
activities. Two of them found real bugs, which Code0 then fixed with tests:

| Activity                 | Outcome                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| Trace a photo upload     | Explained the path from browser to database                                                      |
| Review metadata handling | GPS without N/S or E/W markers could be stored in the wrong hemisphere. It now counts as missing |
| Investigate an edge case | A memory could keep a photograph deleted at the same moment. Cleanup now always runs             |

Questions, screenshots, commits and what was left unchanged are in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md).

## Known limitations

- Originals are not stored, so MemoryMap does not replace a backup.
- HEIC files, the iPhone default, are not supported. Export them as JPEG.
- Only byte-for-byte duplicates are detected, not similar photographs.
- Place names are typed by the user; there is no address lookup.
- Travelling from A to B and back gives separate suggestions.
- The map shows at most 5,000 photographs and needs a connection for its background.
- There is no password reset, email verification or account deletion.
- Signing out does not revoke a token that was already copied.
- Not yet tested with real camera files, or in Firefox or Safari.

## Future improvements

Session revocation, account deletion, batch editing, similar-photograph suggestions, map loading by
viewport and external image storage. Details are in [docs/PROPOSED_ISSUES.md](docs/PROPOSED_ISSUES.md).

## Project structure

```text
client/src/
  components/     reusable interface parts, maps, gallery and timeline
  features/       auth, photos, memories and analytics
  hooks/ layouts/ pages/ services/
client/tests/     component and logic tests
server/src/
  routes/ controllers/ services/ models/
  middleware/ validators/ config/ utils/ types/
server/tests/     unit and integration tests
shared/src/       schemas, types and constants used by both sides
scripts/          database, seed, screenshots and browser workflows
docs/             technical documentation
.github/          CI workflow and templates
```

## Documentation

[Architecture](docs/ARCHITECTURE.md) | [API](docs/API.md) | [Database](docs/DATABASE.md) |
[Algorithms](docs/ALGORITHMS.md) | [Testing](docs/TESTING.md) | [Security](docs/SECURITY.md) |
[Open source](docs/OPEN_SOURCE.md) | [Development journey](docs/DEVELOPMENT_JOURNEY.md) |
[Assessment checklist](docs/ASSESSMENT_CHECKLIST.md) | [Interview guide](docs/INTERVIEW_GUIDE.md)

## License

[MIT](LICENSE), confirmed by the author. Dependencies keep their own licences.

## Author

[Nikhil-2x](https://github.com/Nikhil-2x). Source code: [Nikhil-2x/MemoryMap](https://github.com/Nikhil-2x/MemoryMap).
