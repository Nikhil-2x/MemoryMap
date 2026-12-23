# Database

MongoDB with three collections. `_id`, `createdAt` and `updatedAt` are present on all of them.

```mermaid
erDiagram
  USER ||--o{ PHOTO : owns
  USER ||--o{ MEMORY : owns
  MEMORY }o--o{ PHOTO : "photoIds"
```

## users

| Field          | Notes                                                               |
| -------------- | ------------------------------------------------------------------- |
| `name`         | Up to 80 characters                                                 |
| `email`        | Lowercased, unique                                                  |
| `passwordHash` | bcrypt, cost 12. `select: false`, so it is never loaded by accident |
| `retainGps`    | Default for new uploads                                             |
| `isDemo`       | Set only by the seed script; labels sample data in the interface    |

## photos

| Field                                         | Notes                                                        |
| --------------------------------------------- | ------------------------------------------------------------ |
| `ownerId`                                     | Reference to the user                                        |
| `title`, `notes`                              | Written by the user                                          |
| `originalFilename`                            | Last path segment, control characters removed                |
| `fileHash`                                    | SHA-256 of the original bytes. Never sent to the client      |
| `mimeType`, `originalSize`, `width`, `height` | Detected from content; dimensions after orientation          |
| `capturedLocalDate`, `capturedLocalTime`      | Strings as the camera recorded them, with no timezone        |
| `captureTimezoneOffset`                       | Such as `+05:30`, only when known                            |
| `capturedAtUtc`                               | Only when the time and the offset are both known             |
| `dateSource`, `locationSource`                | `exif`, `manual` or `missing`                                |
| `location`                                    | GeoJSON Point `[longitude, latitude]`. Left out when unknown |
| `locationLabel`                               | A place name typed by the user                               |
| `cameraMake`, `cameraModel`                   | Optional                                                     |
| `isFavourite`                                 |                                                              |
| `previewData`, `thumbnailData`                | WebP bytes, at most 1.5 MB and 150 KB. `select: false`       |
| `previewMimeType`, `thumbnailMimeType`        |                                                              |

Dates are strings because a JavaScript `Date` is an instant, and most cameras do not record enough to
know the instant. `YYYY-MM-DD` also sorts and compares correctly in an index. A document stays below
about 1.7 MB, far from MongoDB's 16 MB limit.

## memories

| Field                                  | Notes                                                           |
| -------------------------------------- | --------------------------------------------------------------- |
| `ownerId`, `title`, `description`      |                                                                 |
| `photoIds`                             | Up to 1,000 references. A photograph may be in several memories |
| `startDate`, `endDate`, `coverPhotoId` | Derived, see below                                              |
| `creationSource`                       | `manual`, `suggestion` or `merge`                               |

## Indexes

| Collection | Index                                                | Used for                                                                                       |
| ---------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| users      | `email` unique                                       | Sign-in, preventing duplicate accounts                                                         |
| photos     | `ownerId, fileHash` unique                           | Duplicate detection                                                                            |
| photos     | `ownerId, capturedLocalDate, capturedLocalTime, _id` | Timeline and gallery order, date ranges                                                        |
| photos     | `ownerId, createdAt`                                 | Latest uploads                                                                                 |
| photos     | `location` 2dsphere                                  | Ready for viewport queries. No current query uses it. Documents without a location are skipped |
| memories   | `ownerId, createdAt`                                 |                                                                                                |
| memories   | `ownerId, startDate`                                 | Memory list order                                                                              |
| memories   | `ownerId, photoIds`                                  | Finding the memories that contain a photograph                                                 |

The server waits for the indexes to exist before it accepts requests, because the unique ones enforce
correctness.

## Integrity and ownership

- Every query includes `ownerId`. Lookups by id go through `ownership.service.ts`.
- Adding photographs to a memory first confirms that the user owns every one of them.
- `syncDerivedFields` recalculates a memory's dates and cover from its members, and drops references to
  photographs that no longer exist. It runs after creating, editing and merging, after a member's date
  changes, and after a member is deleted. The cover falls back to the earliest member.

There are no multi-document transactions, because a standalone MongoDB does not support them. Operations
are ordered so that an interruption is harmless:

- **Delete a photograph:** the photograph goes first, then its references. A leftover reference is
  removed at the memory's next synchronisation. Until then only its stored count can be too high.
- **Merge:** the target receives every member before the others are deleted. An interruption leaves an
  extra memory and never loses a membership.

## Deletion

| Action              | Effect                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| Delete a photograph | Removes its record and both images, and updates its memories. An emptied memory is kept, shown as empty |
| Delete a memory     | Removes the memory only                                                                                 |
| Delete an account   | Not implemented; see [SECURITY.md](SECURITY.md)                                                         |
