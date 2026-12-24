# Interview guide

Short answers with the code behind them. Open each file while reading, and explain it in your own words.
Paths under "services" are in `server/src/services/`.

## Suggested reading order

1. `server/src/app.ts` and `server/src/routes/index.ts`: how a request enters
2. `photo.service.ts`, `uploadPhoto`: the central workflow
3. `metadata.service.ts` and `image.service.ts`: the two library integrations
4. `grouping.service.ts`: the algorithm
5. `memory.service.ts`, `syncDerivedFields`: consistency without transactions
6. `client/src/pages/MapPage.tsx` and `client/src/components/map/`

## Overview

**1. What does it do, and for whom?**
It turns a folder of photographs into a private map, timeline and set of memories, using the date and place
already inside the files. It is for people who want to find moments rather than filenames.

**2. Why MERN?**
Photograph metadata is irregular, which fits documents, and MongoDB understands GeoJSON. One language allows
`shared/src/schemas.ts` to validate both forms and requests. A relational database would also work, and
would make the link between photographs and memories stricter.

**3. What happens when a photograph is uploaded?**
Multer holds it in memory. `uploadPhoto` hashes it, checks for a duplicate and the collection limit, then
`processImage` detects, decodes and resizes it. `extractMetadata` reads the EXIF block. One document is
inserted, and the original is discarded.

**4. How is the backend organised?**
Routes list endpoints, controllers validate and respond, services decide, and models store. Services do not
know about HTTP requests, and the grouping algorithm does not know about the database.

## Metadata and images

**5. Why Exifr, and how is it used?**
It reads selected tags quickly and is MIT licensed. `extractMetadata` requests eight tags, with
`reviveValues: false` so that dates stay as text.

**6. Why does Sharp run before Exifr?**
Sharp proves that the file is a valid image, and extracts the EXIF block from any format. Exifr cannot open
WebP files itself.

**7. How are dates and timezones handled?**
EXIF dates usually have no timezone. The local date and time are stored as strings, and `buildCaptureTime`
adds a UTC instant only when the offset is known. A photograph taken at 02:30 in India stays on its own day
although UTC is a day behind.

**8. What if the metadata is missing or damaged?**
The photograph is stored with the source `missing` and appears in Needs review. The upload date is never
used as a substitute. Damaged EXIF does not fail the upload.

**9. How is a file's type verified?**
`detectMimeType` looks at its first bytes, not its name. Sharp must then decode it completely.

**10. How do you stop a small file that expands into a huge image?**
The dimensions are read before decoding, and anything above 50 megapixels is refused. `TaskLimiter` allows
two decodes at a time and twenty waiting.

**11. Why are previews stored in MongoDB?**
It needs no other service, and one permission check protects both record and image. The previews are capped
at 1.5 MB and 150 KB. For large collections I would move them to GridFS or object storage.

## Duplicates and database

**12. How does duplicate detection work?**
`fingerprint` calculates SHA-256 of the original bytes. The hash is unique per owner.

**13. Why is checking first not enough?**
Two identical uploads can both find nothing and both insert. The unique index makes the second insert fail,
and `isDuplicateKeyError` turns that into a 409. An integration test sends six at once.

**14. Which indexes matter?**
The unique `ownerId + fileHash`, and the one on owner, date, time and id, which gives timeline order. The
`2dsphere` index is prepared for viewport queries, but nothing uses it yet.

**15. Why does GeoJSON put longitude first?**
The standard treats it as x, then y. Swapping them is a common bug, so the API accepts named `latitude` and
`longitude`, and the conversion happens in `photo.service.ts`. An integration test checks the order.

**16. How do memories stay consistent without transactions?**
`syncDerivedFields` recalculates dates, cover and members from the photographs that exist. Operations are
ordered so that a crash leaves something extra and never loses data. For example, a merge fills the target
before deleting the others. A replica set would allow real transactions.

## Grouping

**17. Explain the algorithm.**
Sort by local time, then walk once. A photograph joins the current group if it is within 48 hours of the
previous one, within 50 km of the group's first, and within seven calendar days of it. Otherwise it starts a
new group. See `split` in `grouping.service.ts`.

**18. Why measure from the first photograph?**
Comparing neighbours only would chain a long drive into one group. A fixed anchor bounds each group.

**19. What is the complexity?**
O(n log n) for sorting and O(n) for the walk.

**20. Is this AI?**
No. It is a rule-based heuristic. The same input always gives the same result, and each suggestion states
its reason.

**21. Where does it fail?**
Going from A to B and back gives three groups. An unusual first photograph can split a trip. Users can merge
and edit memories to correct this.

**22. How is distance calculated?**
With the haversine formula in `distanceKm`. It treats the Earth as a sphere, an error of up to about 0.5
percent.

## Frontend

**23. How is state managed?**
Server data in TanStack Query, filters and the open photograph in the address, and the rest in components.
`refreshCollection` refreshes every view after a change, since they share the same records.

**24. How does the map work?**
`GET /map/photos` returns GeoJSON. MapLibre clusters it, and `PhotoMap` draws a button for each cluster or
photograph, so the map works with a keyboard. If the style fails to load, `loadMapStyle` returns a plain
background. Without WebGL, a message and the list remain.

**25. Why `XMLHttpRequest` for uploads?**
`fetch` cannot report upload progress. See `sendPhoto` in
`client/src/features/photos/uploadQueue.ts`.

## Security

**26. How does authentication work?**
bcrypt checks the password, and a signed JWT is set in an `HttpOnly`, `SameSite=Strict` cookie. Page scripts
cannot read it, unlike a token in local storage. `rejectCrossSite` also refuses changes from other origins.

**27. How is one user kept out of another's data?**
Every query contains the owner. Lookups by id go through `ownership.service.ts` and return 404, so an
attacker cannot learn whether an id exists. Tests check every endpoint.

**28. How is location privacy protected?**
Previews contain no metadata, GPS can be discarded before storage, and images require a session. The map
provider still sees which area is viewed. The data is not end-to-end encrypted.

**29. What is the weakest point in the security?**
Signing out does not revoke a copied token, and there is no password reset. A token version on the user
would fix the first.

## Quality

**30. Which bug taught you the most?**
The maps were blank although every test passed. MapLibre's CSS overrode the container's position and its
height became zero. Now the screenshot script checks the map's height. See
[TESTING.md](TESTING.md).

**31. How would you scale it?**
Object storage first, then a queue for image processing, shared rate limits in Redis, and loading the map by
viewport.

**32. How was AI used?**
Claude Code wrote the implementation from a specification. Be open about this. Say what you reviewed, tested
and changed yourself. Code0 reviewed the finished code and wrote two fixes: GPS without direction markers, and
deleting a photograph while it is added to a memory. Be ready to explain both; see
[CODE0_USAGE.md](CODE0_USAGE.md).

## Exercises worth doing first

- Change `maxDistanceKm` in `shared/src/constants.ts`, and predict which tests fail before running them.
- Remove the unique index from `server/src/models/photo.ts`, and see which integration test notices.
- Follow one failed upload from `processImage` to the message on screen.
