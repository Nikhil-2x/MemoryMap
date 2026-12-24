# Assessment checklist

**The submission is not complete yet.** The application is finished, but the publication
steps are pending. "Complete" means implemented and checked on the development computer.

| Requirement                          | Implementation                                              | Evidence                                                                       | Status       |
| ------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------ |
| MERN stack                           | React client, Express API on Node.js, MongoDB with Mongoose | `client/`, `server/`                                                           | Complete     |
| Authentication                       | bcrypt, JWT in an HttpOnly cookie                           | `server/tests/integration/auth.test.ts`                                        | Complete     |
| User isolation                       | Owner filter on every query                                 | `photos.test.ts`, `memories.test.ts`, workflow 5                               | Complete     |
| Photo upload and validation          | Content detection, size and pixel limits                    | `photos.test.ts`, `files.test.ts`                                              | Complete     |
| EXIF extraction                      | Exifr, with sources recorded                                | `metadata.test.ts`, workflow 1                                                 | Complete     |
| Duplicate detection                  | SHA-256 and a unique index                                  | `photos.test.ts`, workflow 4                                                   | Complete     |
| Interactive map                      | MapLibre with clusters and fallbacks                        | Workflows 1, 7 and 8, screenshots                                              | Complete     |
| Timeline                             | By day and month, with date filters                         | `photos.test.ts`, screenshot                                                   | Complete     |
| Memory suggestions                   | Deterministic grouping with reasons                         | `grouping.test.ts`, workflow 3                                                 | Complete     |
| Memory management                    | Create, edit, merge and delete                              | `memories.test.ts`                                                             | Complete     |
| Manual metadata correction           | Editor with a location picker                               | `photos.test.ts`, workflow 2                                                   | Complete     |
| Analytics                            | Aggregated from stored records                              | `memories.test.ts`, screenshot                                                 | Complete     |
| Accessibility                        | Labels, keyboard use, contrast                              | axe-core scan (workflow 9). No screen reader test                              | Partial      |
| Responsive layout                    | Desktop and phone                                           | Screenshots at 1440 and 390 px. No real phone                                  | Partial      |
| At least one open-source integration | Exifr, MapLibre and Sharp, with attribution                 | [OPEN_SOURCE.md](OPEN_SOURCE.md)                                               | Complete     |
| Automated tests                      | Unit, integration, client and browser                       | [TESTING.md](TESTING.md)                                                       | Complete     |
| Technical documentation              | README and `docs/`                                          | This folder                                                                    | Complete     |
| Demo data                            | Generated images, guarded seed script                       | `scripts/seed.ts`                                                              | Complete     |
| Real camera photographs              |                                                             | Only generated images were tested                                              | Not verified |
| GitHub Actions                       | `.github/workflows/ci.yml`                                  | Has not run on GitHub                                                          | Not verified |
| Code0: at least 3 activities         | Three done, two bugs fixed                                  | [CODE0_USAGE.md](CODE0_USAGE.md), screenshots, commits `36dc049` and `0f93282` | Complete     |
| Public GitHub repository             |                                                             | Needs the author's approval                                                    | Pending      |
| GitHub issues                        | Drafts in [PROPOSED_ISSUES.md](PROPOSED_ISSUES.md)          | None opened                                                                    | Pending      |
| Release `v1.0.0`                     |                                                             | After final verification                                                       | Pending      |
| Licence                              | MIT                                                         | [LICENSE](../LICENSE), confirmed by the author                                 | Complete     |
| Author details                       | GitHub profile and repository link                          | README, Author section                                                         | Complete     |

## Before submitting

- [x] Carry out three Code0 activities
- [ ] Read both Code0 fixes, `36dc049` and `0f93282`, and be able to explain them
- [ ] Do the manual checks in [TESTING.md](TESTING.md)
- [x] Confirm the licence
- [ ] Publish the repository and check that CI passes
- [ ] Open the genuine issues and create the release
- [ ] Read [INTERVIEW_GUIDE.md](INTERVIEW_GUIDE.md) with the code open
