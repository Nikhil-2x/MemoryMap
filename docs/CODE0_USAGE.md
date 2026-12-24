# Code0 usage

> **Status: 3 activities completed on 24 December 2026. They led to two bug fixes.**

I used the [Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) (`frigga.code0`, shown as
CodeZero) in VS Code, with Claude as the AI provider. I asked it three questions about MemoryMap in one chat. I did
not add the repository to a CodeZero index, so it read my local files.

Code0 found two real bugs. I asked it to fix them, and I committed each fix separately. I also used Claude Code, a
separate tool, to prepare the questions, check Code0's answers and help write this page.

---

## Activity 1: Trace a photo upload

|                     |                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date                | 24 December 2026                                                                                                                                                                                                                                                                                                                                                                                                                    |
| What I asked        | How does a photo travel from the upload request to the database? Which function runs at each step?                                                                                                                                                                                                                                                                                                                                  |
| What Code0 answered | The browser sends each file in its own request (`sendPhoto`). Middleware applies rate limits, blocks cross-site requests, checks the session and reads the file into memory. The controller calls `uploadPhoto` in `photo.service.ts`, which hashes the file, checks for a duplicate, runs `processImage` and `extractMetadata`, then saves one document with `PhotoModel.create`. The unique index has the final say on duplicates |
| How it was verified | I had Claude Code compare the main steps and a sample of the line references with the code. They matched                                                                                                                                                                                                                                                                                                                            |
| Outcome             | An explanation of the central workflow. No code changed                                                                                                                                                                                                                                                                                                                                                                             |
| Screenshots         | [1.1](screenshots/code0-1.1.png), [1.2](screenshots/code0-1.2.png)                                                                                                                                                                                                                                                                                                                                                                  |

## Activity 2: Review metadata handling

|                       |                                                                                                                                                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date                  | 24 December 2026                                                                                                                                                                                                                              |
| What I asked          | What happens when EXIF is missing, damaged or has an impossible date? Could a wrong value be stored?                                                                                                                                          |
| What Code0 answered   | Missing, damaged or impossible values are stored as missing. A wrong value that looks valid can still get through: GPS without its N/S or E/W marker, GPS minutes above 59, `0, 0` coordinates, or a date from a camera whose clock was wrong |
| What I accepted       | The GPS marker fix. Without markers, a photo from the southern or western hemisphere was placed on the wrong side of the world                                                                                                                |
| What I left unchanged | GPS minutes above 59 are still accepted, and are listed in [PROPOSED_ISSUES.md](PROPOSED_ISSUES.md). `0, 0` and wrong clocks also stay, because the file alone cannot prove them wrong                                                        |
| What changed          | In `metadata.service.ts`, the new `hasGpsReferences` requires `N` or `S` for latitude and `E` or `W` for longitude. Otherwise the location counts as missing. The date and camera are still kept                                              |
| How it was verified   | Code0 added nine unit cases. I had Claude Code reproduce the bug and run the tests: the seven invalid cases fail on the old code, and all nine pass on the new code                                                                           |
| Commit                | `0f93282`                                                                                                                                                                                                                                     |
| Screenshots           | [2.1](screenshots/code0-2.1.png), [2.2](screenshots/code0-2.2.png)                                                                                                                                                                            |

## Activity 3: Investigate an edge case

|                       |                                                                                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date                  | 24 December 2026                                                                                                                                                                                                                                                      |
| What I asked          | If a photo is deleted while another request adds it to a memory, can the memory keep a broken reference?                                                                                                                                                              |
| What Code0 answered   | Yes, with unlucky timing. `deletePhoto` looked for affected memories before deleting. If the photo was added in between, the cleanup was skipped, leaving a wrong count and possibly wrong dates or a broken cover. Code0 reproduced this against a temporary MongoDB |
| What I accepted       | The fix for the broken reference                                                                                                                                                                                                                                      |
| What I left unchanged | A smaller race in `syncDerivedFields` that can leave an old date or cover. It is listed in [PROPOSED_ISSUES.md](PROPOSED_ISSUES.md)                                                                                                                                   |
| What changed          | In `photo.service.ts`, `deletePhoto` now deletes the photo first, then always calls `syncMemoriesContaining` to remove it from every memory that still holds it                                                                                                       |
| What Code0 got wrong  | It started an unnecessary 880 MB MongoDB download. It noticed, stopped it and used the copy already in the project                                                                                                                                                    |
| How it was verified   | Code0 added an integration test that forces this timing. I had Claude Code run it: it fails on the old code and passes on the new code                                                                                                                                |
| Commit                | `36dc049`                                                                                                                                                                                                                                                             |
| Screenshots           | [3.1](screenshots/code0-3.1.png), [3.2](screenshots/code0-3.2.png), [3.3](screenshots/code0-3.3.png)                                                                                                                                                                  |

## Test results after both fixes

On 24 December 2026, lint, type checks and the production build succeeded, and 67 server unit, 26 client and 51
integration tests passed. The browser workflows were not run again.

---

# Optional further activities, not done

## Activity 4 (optional): Look for coupling or repetition — PENDING

**Suggested question:** `photo.service.ts` is the largest service. Would you split it, and where?

|                               |     |
| ----------------------------- | --- |
| Date                          |     |
| What I asked                  |     |
| What Code0 answered           |     |
| Accepted or rejected, and why |     |
| How I verified it             |     |
| Outcome                       |     |
| Commit, if any                |     |
| Screenshot                    |     |

## Activity 5 (optional): Find missing tests — PENDING

**Suggested question:** Which behaviour of `grouping.service.ts` or `ownership.service.ts` has no test?

|                               |     |
| ----------------------------- | --- |
| Date                          |     |
| What I asked                  |     |
| What Code0 answered           |     |
| Accepted or rejected, and why |     |
| How I verified it             |     |
| Outcome                       |     |
| Commit, if any                |     |
| Screenshot                    |     |
