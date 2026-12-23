# API

Base path: `/api/v1`. All bodies are JSON except the upload, which is multipart. Requests are
authenticated by the `memorymap_session` cookie set at sign-in.

```json
{ "success": true, "data": {} }
```

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Latitude must be -90 to 90",
    "details": [{ "path": "coordinates.latitude", "message": "Latitude must be -90 to 90" }]
  }
}
```

## Errors common to every endpoint

| Status | Code                 | Meaning                                           |
| ------ | -------------------- | ------------------------------------------------- |
| 400    | `VALIDATION_ERROR`   | A parameter or field is invalid; see `details`    |
| 400    | `INVALID_REQUEST`    | The body is not valid JSON                        |
| 401    | `UNAUTHENTICATED`    | No session, or it expired                         |
| 403    | `CROSS_SITE_REQUEST` | A change was requested from another origin        |
| 404    | `NOT_FOUND`          | It does not exist or belongs to someone else      |
| 413    | `BODY_TOO_LARGE`     | JSON over 100 KB                                  |
| 429    | `RATE_LIMITED`       | Too many requests                                 |
| 500    | `INTERNAL_ERROR`     | Unexpected; details appear only in the server log |

Identifiers are 24 hexadecimal characters. Dates are `YYYY-MM-DD` and must exist in the calendar.
`page` starts at 1 and `limit` is at most 100.

## Authentication

| Method and route      | Session | Body                        | Success                         |
| --------------------- | ------- | --------------------------- | ------------------------------- |
| `POST /auth/register` | No      | `name`, `email`, `password` | 201 `{ user }`, sets the cookie |
| `POST /auth/login`    | No      | `email`, `password`         | 200 `{ user }`, sets the cookie |
| `POST /auth/logout`   | No      | None                        | 200 `null`, clears the cookie   |
| `GET /auth/me`        | Yes     | None                        | 200 `{ user }`                  |
| `PATCH /auth/me`      | Yes     | `{ "retainGps": false }`    | 200 `{ user }`                  |

Passwords need 8 characters or more, a letter and a number, and at most 72 bytes. Emails are trimmed
and lowercased.

```json
{ "name": "Asha", "email": "asha@example.com", "password": "correct-horse-1" }
```

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "665f1c…",
      "name": "Asha",
      "email": "asha@example.com",
      "retainGps": true,
      "isDemo": false,
      "createdAt": "2025-12-20T10:00:00.000Z"
    }
  }
}
```

Errors: 409 `EMAIL_IN_USE`, 401 `INVALID_CREDENTIALS` (the same for an unknown email and a wrong
password). Failed attempts are limited to 20 per IP address in 15 minutes.

## Photographs (session required)

### `POST /photos`

Multipart form with one image in `photo` and an optional `retainGps` (`true` or `false`) that overrides
the account preference. Send fields before the file.

```bash
curl -b cookies.txt -F retainGps=true -F photo=@beach.jpg http://localhost:5050/api/v1/photos
```

201:

```json
{
  "success": true,
  "data": {
    "gpsDiscarded": false,
    "photo": {
      "id": "665f1d…",
      "title": "",
      "notes": "",
      "originalFilename": "beach.jpg",
      "mimeType": "image/jpeg",
      "originalSize": 236513,
      "width": 1600,
      "height": 1200,
      "capturedLocalDate": "2025-12-10",
      "capturedLocalTime": "14:30:00",
      "captureTimezoneOffset": "+05:30",
      "capturedAtUtc": "2025-12-10T09:00:00.000Z",
      "dateSource": "exif",
      "coordinates": { "latitude": 15.2993, "longitude": 74.124 },
      "locationLabel": null,
      "locationSource": "exif",
      "cameraMake": "Example",
      "cameraModel": null,
      "isFavourite": false,
      "memories": [],
      "uploadedAt": "2025-12-20T10:00:00.000Z"
    }
  }
}
```

| Status | Code                                                                | Cause                                                             |
| ------ | ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 400    | `FILE_REQUIRED`, `INVALID_UPLOAD`                                   | No file, or unexpected form parts                                 |
| 400    | `CORRUPT_IMAGE`                                                     | The format was recognised but decoding failed                     |
| 403    | `PHOTO_LIMIT_REACHED`                                               | The account holds `MAX_PHOTOS_PER_USER` photographs               |
| 409    | `DUPLICATE_PHOTO`                                                   | The same bytes are already stored for this user                   |
| 413    | `FILE_TOO_LARGE`, `IMAGE_DIMENSIONS_TOO_LARGE`, `PREVIEW_TOO_LARGE` | Over a size limit                                                 |
| 415    | `UNSUPPORTED_MEDIA_TYPE`                                            | Not JPEG, PNG or WebP, judged by content                          |
| 429    | `RATE_LIMITED`, `SERVER_BUSY`                                       | 150 uploads per account in 15 minutes, or a full processing queue |

### `GET /photos`

| Query              | Values                                                          |
| ------------------ | --------------------------------------------------------------- |
| `q`                | Text in the title, filename or place name; up to 100 characters |
| `from`, `to`       | Capture date range, inclusive                                   |
| `located`, `dated` | `yes` or `no`                                                   |
| `favourite`        | `yes`                                                           |
| `review`           | `any`, `location`, `date` or `both` (what is missing)           |
| `memoryId`         | Only members of this memory                                     |
| `sort`             | `captured-desc` (default), `captured-asc`, `uploaded-desc`      |
| `page`, `limit`    | Default 1 and 24                                                |

Returns `{ photos, pagination: { page, limit, total, pages } }`. Image bytes are never included.

### Single photographs

| Method and route              | Body                                        | Returns                                |
| ----------------------------- | ------------------------------------------- | -------------------------------------- |
| `GET /photos/:id`             | None                                        | The photograph                         |
| `PATCH /photos/:id`           | `title` (120), `notes` (2000), at least one | The photograph                         |
| `PATCH /photos/:id/metadata`  | See below                                   | The photograph                         |
| `PATCH /photos/:id/favourite` | `{ "isFavourite": true }`                   | The photograph                         |
| `DELETE /photos/:id`          | None                                        | `null`; also removed from its memories |
| `GET /photos/:id/thumbnail`   | None                                        | WebP, longest side up to 480 px        |
| `GET /photos/:id/preview`     | None                                        | WebP, longest side up to 1600 px       |

Images are sent with `Cache-Control: private, no-cache` and an `ETag`, so browsers must check with the
server (and hold a session) before reusing a copy. A match returns 304.

Metadata fields left out are unchanged, and `null` clears a value:

```json
{
  "capture": { "date": "2025-12-10", "time": "14:30:00", "timezoneOffset": "+05:30" },
  "coordinates": { "latitude": 15.2993, "longitude": 74.124 },
  "locationLabel": "Goa"
}
```

`time` and `timezoneOffset` are optional, but an offset needs a time.

## Map and timeline (session required)

`GET /map/photos?from&to&memoryId` returns a GeoJSON `FeatureCollection` with `[longitude, latitude]`
points, plus `truncated: true` when there are more than 5,000.

```json
{
  "type": "Feature",
  "geometry": { "type": "Point", "coordinates": [74.124, 15.2993] },
  "properties": {
    "id": "665f1d…",
    "title": "beach.jpg",
    "date": "2025-12-10",
    "locationLabel": "Goa"
  }
}
```

`GET /timeline?from&to&sort&page&limit` takes `sort` as `newest` (default) or `oldest` and returns:

- `days`: `{ date, count, photos }`. `count` covers the whole day even if it continues on another page.
- `index`: photographs per year and month within the range.
- `undatedCount`, and `pagination` counted in photographs (default limit 40).

## Memories (session required)

| Method and route            | Input                                                                                                | Returns                                               |
| --------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `GET /memories`             | `page`, `limit`                                                                                      | `{ memories, pagination }`                            |
| `POST /memories`            | `title`, `photoIds` (1 to 1000), optional `description`, `creationSource` (`manual` or `suggestion`) | 201, the memory                                       |
| `GET /memories/suggestions` | `maxGapHours` (1 to 168), `maxDistanceKm` (1 to 500), `maxDurationDays` (1 to 31)                    | Suggestions                                           |
| `GET /memories/:id`         | None                                                                                                 | The memory; list members with `GET /photos?memoryId=` |
| `PATCH /memories/:id`       | Any of `title`, `description`, `addPhotoIds`, `removePhotoIds`, `coverPhotoId`                       | The memory                                            |
| `DELETE /memories/:id`      | None                                                                                                 | `null`; photographs are kept                          |
| `POST /memories/merge`      | `title`, `memoryIds` (2 to 10)                                                                       | The first memory, holding all members                 |

```json
{
  "id": "665f20…",
  "title": "Goa trip",
  "description": "",
  "photoCount": 3,
  "startDate": "2025-12-10",
  "endDate": "2025-12-12",
  "coverPhotoId": "665f1d…",
  "creationSource": "suggestion",
  "createdAt": "2025-12-20T10:05:00.000Z",
  "updatedAt": "2025-12-20T10:05:00.000Z"
}
```

Suggestion response:

```json
{
  "suggestions": [
    {
      "id": "place-and-time-665f1d…-665f1f…-3",
      "kind": "place-and-time",
      "suggestedTitle": "Goa, 10–12 December 2025",
      "reason": "Grouped because 3 photographs were captured within 3 calendar days and within 7 km of the group's first photograph.",
      "photoIds": ["665f1d…", "665f1e…", "665f1f…"],
      "startDate": "2025-12-10",
      "endDate": "2025-12-12",
      "maxDistanceKm": 6.2
    }
  ],
  "ungroupedCount": 1,
  "thresholds": { "maxGapHours": 48, "maxDistanceKm": 50, "maxDurationDays": 7 }
}
```

Errors: 400 `INVALID_PHOTO_REFERENCES` (an id is missing or not yours), `INVALID_COVER`,
`MEMORY_TOO_LARGE`.

## Analytics and health

`GET /analytics/overview` (session required) returns `totals` (`photos`, `located`, `unlocated`, `undated`,
`needsReview`, `favourites`, `memories`), `firstDate`, `lastDate`, `byMonth` and `topLabels`.

`GET /health` needs no session: 200 `{ "status": "ok", "database": "connected" }`, or 503
`DATABASE_UNAVAILABLE`.
