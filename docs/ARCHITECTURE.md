# Architecture

MemoryMap is a modular monolith: one React application, one Express application and one MongoDB
database. In production Express also serves the built frontend, so everything shares one origin.

```mermaid
flowchart TD
  subgraph Browser
    Pages[Pages and components] --> Hooks[Feature hooks, TanStack Query]
    Map[MapLibre GL JS]
  end
  Hooks -->|REST, session cookie| Mw
  Map -->|tile requests only| Tiles[(Map provider)]
  subgraph Express
    Mw[Helmet, rate limits, origin check, auth] --> Ctl[Controllers: validate and respond]
    Ctl --> Svc[Services: business logic]
    Svc --> Mdl[Mongoose models]
  end
  Mdl --> DB[(MongoDB)]
  Shared[shared: Zod schemas, DTOs, constants] -.-> Hooks
  Shared -.-> Ctl
```

## Backend

| Service                | Responsibility                                            |
| ---------------------- | --------------------------------------------------------- |
| `auth.service.ts`      | Passwords, session tokens, account preferences            |
| `image.service.ts`     | Format detection, decoding, previews, bounded concurrency |
| `metadata.service.ts`  | EXIF extraction and normalisation                         |
| `duplicate.service.ts` | SHA-256 fingerprints                                      |
| `geo.service.ts`       | Coordinate validation and haversine distance              |
| `grouping.service.ts`  | Pure memory grouping algorithm, no database access        |
| `memory.service.ts`    | Saved memories, derived fields, suggestions               |
| `photo.service.ts`     | Upload pipeline, queries, corrections, deletion           |
| `analytics.service.ts` | Aggregated figures                                        |
| `ownership.service.ts` | Every lookup by id, always filtered by owner              |

### Request lifecycle

1. Helmet sets security headers. JSON bodies are limited to 100 KB and cookies are parsed.
2. The general rate limit and the cross-site check run (`rejectCrossSite`).
3. `requireAuth` verifies the session token and sets `res.locals.userId`.
4. The controller parses input with a shared Zod schema and calls one service function.
5. The service reads or writes through Mongoose, always filtered by owner.
6. `respond` wraps the result. Any thrown error reaches `errorHandler`, the only error writer.
   Express 5 forwards rejected promises by itself, so no async wrapper is needed.

### Photo processing

```mermaid
sequenceDiagram
  participant C as Client
  participant A as Express and Multer
  participant P as photo.service
  participant I as image.service (Sharp)
  participant E as metadata.service (Exifr)
  participant D as MongoDB
  C->>A: POST /photos (one image)
  A->>A: session, upload limit, 10 MB cap
  A->>P: original bytes in memory
  P->>P: SHA-256 fingerprint
  P->>D: already stored? collection full?
  P->>I: detect format, check pixels, decode
  I-->>P: WebP preview, thumbnail, EXIF block
  P->>E: EXIF block
  E-->>P: permitted fields, normalised
  P->>P: drop GPS if the user opted out
  P->>D: insert (unique index settles races)
  P-->>C: 201 with metadata, or 409 duplicate
  Note over A,P: the original bytes are then discarded
```

### Authentication

Registration and sign-in set a signed JWT (HS256) in an `HttpOnly`, `SameSite=Strict` cookie. JavaScript
cannot read it. On load, the client asks `GET /auth/me` who is signed in. If any later request answers
401, the query client clears the session and the router shows the sign-in page.

## Frontend

- **Server state** lives in TanStack Query. Every change to a photograph or memory refreshes all
  collection queries (`refreshCollection`), because the map, timeline, memories and analytics are all
  derived from the same records.
- **View state** such as filters and the open photograph lives in the address (`useFilters`,
  `usePhotoLink`), so reload, Back and bookmarks work.
- **Local state** stays in the component that needs it. No global store was necessary.
- **Maps** load on demand. `useMapLibre` owns the map's life cycle, `PhotoMap` adds clustered markers and
  `LocationPicker` handles a single position.
- **Uploads** use `XMLHttpRequest`, because `fetch` cannot report upload progress. Two files are sent at
  a time, each in its own request.

## Decisions and trade-offs

| Decision                                    | Reason                                                                                 | Cost                                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Schemas in a `shared` workspace             | One definition validates forms and requests and produces the types                     | The server must be bundled for production (tsup)                               |
| Previews stored in MongoDB                  | No paid storage; one system to back up and authorise                                   | Large collections make the database grow quickly                               |
| Originals discarded                         | Less sensitive data held; predictable size                                             | Not a backup, and previews cannot be regenerated                               |
| Suggestions computed on request             | Never stale, cannot overwrite user data                                                | Recomputed each time, capped at 5,000 photographs                              |
| HTML map markers                            | Show the photograph and are reachable by keyboard; no glyph dependency on the provider | Slower than canvas symbols with hundreds on screen; clustering keeps that rare |
| Map style fetched before the map is created | A provider failure becomes a plain background that still shows photographs             | One extra step before the map appears                                          |
| Unknown and foreign records both return 404 | Ids cannot be probed                                                                   | 403 is less often useful for debugging                                         |

## Scaling further

In rough order: move images to GridFS or object storage with signed URLs; process uploads in a queue
with separate workers; share rate-limit counters through Redis so several servers can run; replace
page numbers with cursors for deep paging; use MongoDB transactions on a replica set; query the map by
viewport, for which the `2dsphere` index already exists.
