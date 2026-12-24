# Testing

## Running the tests

```powershell
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
```

Integration tests start a real MongoDB by themselves and download it on first use. To use another server,
set `TEST_MONGODB_URI`. Each test file creates its own database and drops it afterwards.

Browser workflows need the running application (`npm run db:dev` and `npm run dev`) and an installed
Chrome or Edge:

```powershell
npm run verify:workflows      # all nine
npm run verify:workflows 4    # only number 4
```

Run them on their own. They draw maps in software, and the load can make other tests time out.

## Observed results

24 December 2026, Windows 11, Node.js 24.12.0, after the two Code0 fixes. The browser workflows were last run
on 23 December, before those fixes, on another computer with Node.js 24.13.1.

| Check                                          | Result                 |
| ---------------------------------------------- | ---------------------- |
| Lint, formatting and type checks               | Passed                 |
| Server unit tests                              | 67 passed, 4 files     |
| Client tests                                   | 26 passed, 4 files     |
| Integration tests                              | 51 passed, 3 files     |
| Production build                               | Succeeded              |
| Browser workflows against the production build | 9 passed (23 December) |

## What is covered

- **Unit:** EXIF normalisation, coordinates, distance, grouping boundaries, hashing, file detection,
  image sanitising, concurrency limits and configuration.
- **Integration:** every endpoint through HTTP, including access as another user, simultaneous duplicate
  uploads, forged tokens, cross-site requests, rate limits and memory consistency.
- **Client:** form validation, session expiry, filters, empty and error states, upload results and retry.

### Browser workflows

| No. | Workflow                                                                        |
| --- | ------------------------------------------------------------------------------- |
| 1   | Register, sign in, upload, see extracted metadata in the gallery and on the map |
| 2   | Upload without GPS, assign a location, see it on the map                        |
| 3   | Accept a suggestion and open the saved memory                                   |
| 4   | Upload the same file twice                                                      |
| 5   | Try to open another user's photograph                                           |
| 6   | Delete a photograph that belongs to a memory                                    |
| 7   | Use the map while tiles are unavailable                                         |
| 8   | Use the map without WebGL                                                       |
| 9   | Scan ten screens with axe-core; no violations were reported                     |

An automated scan finds only some accessibility problems. It does not replace a screen reader test.

### Clean installation

On 23 December the repository was cloned into an empty folder and installed with `npm ci`. Lint, types, build and all 134
unit, client and integration tests passed there. The seed script and the production server also ran from a
new `.env`. The clone used a MongoDB server that was already running.

## Bugs found during verification

| Bug                                                               | Found by                      | Cause and fix                                                                                                                                                                |
| ----------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Maps were blank, with no error                                    | Screenshots                   | MapLibre's stylesheet overrode the Tailwind positioning and the map had no height. The container now has an explicit size, and the screenshot script checks the map's height |
| The search box kept its text after "Clear filters"                | Client test                   | The field was recreated before the address changed. The page now owns the text                                                                                               |
| The demo "identical copy" was not identical                       | Seed script                   | Random grain was drawn on each render. The bytes are now copied                                                                                                              |
| WebP metadata could not be read                                   | Trying the library before use | Exifr does not open WebP. Sharp now extracts the EXIF block first                                                                                                            |
| Unnamed duplicate landmarks and a skipped heading level           | axe-core                      | Labels and a heading were added                                                                                                                                              |
| GPS without N/S or E/W markers was stored in the wrong hemisphere | Code0                         | Exifr treats a missing marker as north or east. Such a position now counts as missing                                                                                        |
| A memory could keep a photograph deleted while it was being added | Code0                         | Memories were looked up before the deletion. They are now looked up after it                                                                                                 |

## Not verified

- Real photographs from phones and cameras. All test images are generated.
- Firefox, Safari, macOS and Linux.
- Screen readers, and manual testing by a person other than through automated workflows.
- GitHub Actions, until the repository is published.
- Load testing and code coverage.

## Manual checks for the author

1. Upload a JPEG straight from your phone, and compare its date and position with the phone's gallery.
2. Upload a photograph forwarded through a messaging app. It should appear in Needs review.
3. Upload the first file again under a new name. It should be reported as a duplicate.
4. Accept a suggestion, delete one of its photographs, and check the memory's count and dates.
5. Use the site with only a keyboard, and at phone width.

Use a local database for this, and do not commit the photographs.
