# Code0 usage

> **Status: 0 of at least 3 activities recorded. This requirement is not met yet.**
>
> The assessment requires real use of the [Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0)
> (`frigga.code0`). Each record below must be completed by the author after doing the activity. Recommending or
> installing the extension does not count, and neither does work done with another tool.

## How to record an activity

1. Open the repository in VS Code and run **CodeZero: Open Chat** or another command from the palette.
2. Ask the question in your own words. The suggestions below are starting points.
3. Check the answer yourself in the code or with a test **before** accepting it.
4. Fill in the record, including anything Code0 got wrong. Save a screenshot as
   `docs/screenshots/code0-1.png` and so on.
5. If the code changed, commit it and note the real commit hash.

---

## Activity 1: Trace a photo upload — PENDING

**Suggested question:** How does a photograph travel from the upload request to the database? Which
function runs at each step?

**Files to compare with the answer:** `server/src/routes/photo.routes.ts`,
`server/src/controllers/photo.controller.ts`, `server/src/services/photo.service.ts`,
`server/src/models/photo.ts`

|                               |     |
| ----------------------------- | --- |
| Date                          |     |
| What I asked                  |     |
| What Code0 answered           |     |
| Accepted or rejected, and why |     |
| How I verified it             |     |
| Tests or commands run         |     |
| Outcome                       |     |
| Commit, if any                |     |
| Screenshot                    |     |

## Activity 2: Review metadata handling — PENDING

**Suggested question:** What happens when EXIF is missing, damaged or has an impossible date? Is there
any input for which this code would store a wrong value?

**Files:** `server/src/services/metadata.service.ts`, `server/src/services/image.service.ts`,
`server/tests/unit/metadata.test.ts`

|                               |     |
| ----------------------------- | --- |
| Date                          |     |
| What I asked                  |     |
| What Code0 answered           |     |
| Accepted or rejected, and why |     |
| How I verified it             |     |
| Tests or commands run         |     |
| Outcome                       |     |
| Commit, if any                |     |
| Screenshot                    |     |

## Activity 3: Investigate an edge case — PENDING

**Suggested question:** What happens if a photograph is deleted while another request is adding it to a
memory? Can the memory end up with a reference to nothing?

**Files:** `server/src/services/memory.service.ts` (`updateMemory`, `syncDerivedFields`),
`server/src/services/photo.service.ts` (`deletePhoto`)

|                               |     |
| ----------------------------- | --- |
| Date                          |     |
| What I asked                  |     |
| What Code0 answered           |     |
| Accepted or rejected, and why |     |
| How I verified it             |     |
| Tests or commands run         |     |
| Outcome                       |     |
| Commit, if any                |     |
| Screenshot                    |     |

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
