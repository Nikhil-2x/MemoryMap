# Proposed GitHub issues

Drafts to open once the repository is public. Fixed bugs are recorded in [TESTING.md](TESTING.md).

## Improvements

1. **Revoke sessions on sign-out.** A copied token stays valid until it expires. Add a token version to the
   user and compare it when verifying.
2. **Delete an account with all of its data.** Users cannot currently remove everything themselves.
3. **Detect visually similar photographs.** Offer perceptual hashing as a suggestion, never as an automatic
   rejection, since similar photographs are often wanted.
4. **Join time-only groups to a located group from the same days.** Suggest it, without assigning a location.
5. **Edit several photographs at once.** Setting one place for a batch would speed up Needs Review.
6. **Load the map by viewport.** The map returns at most 5,000 points; the `2dsphere` index is ready for this.
7. **Store images outside MongoDB.** GridFS or object storage for larger collections.
8. **Dark theme.**

## Known behaviour to discuss

9. **Undated photographs come first in "Oldest taken" order.** MongoDB sorts missing values lowest. Decide
   whether they should always be last.
10. **Malformed GPS minutes are accepted.** A value such as 99 minutes is converted instead of rejected. Check
    that minutes and seconds are below 60. Found by Code0.
11. **A memory can keep an old date or cover.** This happens if a photograph is deleted between the read and
    the write in `syncDerivedFields`. Retry when the memory has changed in between. Found by Code0.
