# MemoryMap

A personal photo map: upload photographs, extract EXIF, show them on a map and timeline, and suggest
memories. MERN stack, built for a technical hiring assessment.

## Commands

| Command                                              | Purpose                                                                      |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| `npm run db:dev`                                     | Real local MongoDB on port 27017, data in `.data/mongo`                      |
| `npm run dev`                                        | API on `PORT` (5050) and Vite on 5173                                        |
| `npm run seed`                                       | Replace the demo account's data                                              |
| `npm run lint`, `npm run typecheck`, `npm run build` | Static checks and production build                                           |
| `npm run test:unit`                                  | Server unit tests and all client tests                                       |
| `npm run test:integration`                           | API tests against a real MongoDB                                             |
| `npm run verify:workflows [n]`                       | Browser workflows; needs the app running. Run it on its own, it is CPU heavy |
| `npm run screenshots`                                | Recapture `docs/screenshots`; needs a seeded, running app                    |

## Layout

- `shared/src`: Zod schemas, DTO types and constants. The only API contract; both sides import it.
- `server/src`: routes, then controllers (validate, call a service, respond), services (all logic), models.
- `client/src`: `features/` (domain hooks and components), `components/` (reusable), `pages/`, `services/`.

## Rules that must hold

- Load records by id only through `ownership.service.ts`. Foreign and missing records both give 404.
- Capture dates are strings (`YYYY-MM-DD`, `HH:mm:ss`). `capturedAtUtc` exists only if the offset is known.
- Never present the upload date as the capture date, and never infer a location.
- GeoJSON is `[longitude, latitude]`. Zero is a valid coordinate, so never test one for truthiness.
- Leave `location` out when unknown. Update `locationSource` and `dateSource` with the value.
- The `{ ownerId, fileHash }` unique index decides duplicates. The earlier lookup is an optimisation.
- After changing membership, dates or deleting photographs, call the memory sync functions.
- Suggestions are computed, never stored, and skip photographs already in a memory.
- Memory grouping is a heuristic. Do not call it AI.
- Expected failures throw `AppError`. Only `errorHandler` writes error responses.

## Conventions

Strict TypeScript, no `any`. Comments explain why. Conventional commits. Test images are generated
(`server/tests/images.ts`); never commit photographs. Update `docs/` when behaviour changes.

## Assessment constraints

- `docs/CODE0_USAGE.md` records only what the author really did in the Code0 extension. Never fill it
  in on their behalf. At least three activities are needed before submission.
- Record only test results that were observed. Ask before the first public push.

## Status

All MVP features are implemented and verified. Pending: checking that the repository is
public, first CI run, GitHub issues and release. See `docs/ASSESSMENT_CHECKLIST.md`.
