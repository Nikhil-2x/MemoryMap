# Algorithms

## Duplicate detection

`fingerprint` in `duplicate.service.ts` computes SHA-256 over the original upload, before any processing.

1. A quick lookup answers most duplicates without decoding the image.
2. The insert is attempted. If two identical uploads both passed step 1, the unique index on
   `ownerId + fileHash` rejects the second, and error 11000 becomes the same 409 response.

Step 2 gives the guarantee; step 1 only saves work. An integration test sends six identical uploads at
once and expects one 201 and five 409s. Because the key includes the owner, two people can store the
same file.

**Limitation:** only byte-for-byte copies match. A resized, edited or re-saved photograph is a different
file. Cost is linear in file size.

## EXIF dates

EXIF stores `2025:12:10 14:30:00` with no timezone. Newer cameras add a separate `OffsetTimeOriginal`.

| In the file                     | Local date and time                 | Offset  | UTC                 |
| ------------------------------- | ----------------------------------- | ------- | ------------------- |
| `2025:12:10 02:30:00`, `+05:30` | 2025-12-10 02:30:00                 | +05:30  | 2025-12-09 21:00:00 |
| `2025:12:10 14:30:00`, none     | 2025-12-10 14:30:00                 | Unknown | Not stored          |
| `0000:00:00 00:00:00` or blank  | Missing                             |         |                     |
| `2025:02:30 10:00:00`           | Missing, as the date does not exist |         |                     |

The first row shows why the local date is kept: its UTC date is a day earlier, and the photograph would
appear under the wrong day. Exifr's own date conversion is switched off because it applies the server's
timezone. Only `DateTimeOriginal` is accepted. `ModifyDate` often records an edit, and using it would
present a guess as a fact.

Exifr cannot open WebP files, so Sharp isolates the EXIF block from any format and Exifr parses that
block. Damaged EXIF counts as missing and does not fail the upload. So does a GPS position without valid
N/S and E/W references, because its hemisphere would be a guess.

## Distance

`distanceKm` in `geo.service.ts` is the haversine formula with a mean Earth radius of 6371.0088 km. The
Earth is slightly flattened, so results can be off by up to about 0.5 percent, which does not matter
for a 50 km threshold. Rounding is clamped so that opposite points of the globe do not produce `NaN`.
This is a few lines with tests, so Turf.js was not needed.

## Memory grouping

`groupPhotos` in `grouping.service.ts` is a pure function: photographs in, groups out. It is a
deterministic heuristic, not machine learning.

| Threshold         | Default | Meaning                                              |
| ----------------- | ------- | ---------------------------------------------------- |
| `maxGapHours`     | 48      | Longest pause between consecutive photographs        |
| `maxDistanceKm`   | 50      | Furthest a photograph may be from the group's anchor |
| `maxDurationDays` | 7       | Longest event in calendar days, counting both ends   |

These are product choices that suit short trips, not scientific values. All are inclusive. The gap and
distance can be changed on the Memories page, and all three through the API.

1. Drop repeated ids and photographs without a valid date.
2. Sort by local date and time, then by id, so the result never depends on input order.
3. Separate photographs with a location from those without.
4. Walk each list once. A photograph joins the current group if it passes every threshold. Otherwise it
   starts a new group and becomes that group's **anchor**.
5. Describe each group: dates, furthest distance, most common place name, and a reason in words.

```mermaid
flowchart TD
  A[Next photograph in time order] --> B{Within 48 h of the previous one?}
  B -->|no| N[Start a group; this is its anchor]
  B -->|yes| C{Within 7 calendar days of the anchor?}
  C -->|no| N
  C -->|yes| D{Within 50 km of the anchor, or no locations?}
  D -->|no| N
  D -->|yes| J[Join the group]
```

**Why an anchor.** If each photograph were compared only with the previous one, a road trip taking a
picture every 40 km would become a single group across a whole country. Measuring from a fixed first
photograph bounds every group to 50 km around it and 7 days after it.

**Photographs without GPS** form separate time-only groups, and the reason says so. They are not merged
into a located group taken at the same time, since that would imply a location nobody recorded.

### Example

| Photograph | Taken                  | Place  |
| ---------- | ---------------------- | ------ |
| a, b, c    | 10, 11 and 12 December | Goa    |
| d, e       | 18 and 19 December     | Mumbai |

Result: `[a, b, c]` as "Goa, 10–12 December 2025" and `[d, e]` as "Mumbai, 18–19 December 2025". The
first reason reads: "Grouped because 3 photographs were captured within 3 calendar days and within 7 km
of the group's first photograph."

`suggestMemories` then leaves out groups of one (reported as a count) and never considers photographs
already in a memory. Refreshing therefore cannot change anything the user saved.

### Complexity

Sorting costs O(n log n) and the walk O(n), with O(n) memory. A request considers the 5,000 most recent
eligible photographs.

### Known limitations

- Travelling from A to B and back to A within two days gives three groups, not two.
- An unrepresentative first photograph, such as one taken at the departure airport, can split a trip.
- Times are compared as local times, so crossing timezones shifts gaps by a few hours.
- A photograph with a date but no time counts as midnight.
- A wrong camera clock gives wrong groups until the date is corrected.

All of these can be fixed by hand with merge, add and remove.
