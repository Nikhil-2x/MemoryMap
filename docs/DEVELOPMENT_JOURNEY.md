# Development journey

MemoryMap was built from a written specification with Claude Code, an AI coding assistant, which wrote the
code, tests and documentation. The author remains responsible for reviewing and understanding them. Code0
was used afterwards to review the code, and wrote two bug fixes; see [CODE0_USAGE.md](CODE0_USAGE.md).

## Order of work

1. **Foundation.** Workspaces, strict TypeScript, linting, and a `shared` package for schemas and types.
2. **API.** Authentication and ownership came first, then uploads, metadata, map, timeline and memories.
   The grouping algorithm was written as a pure function, so its boundaries could be tested directly.
3. **Client.** Upload and gallery, then map, timeline, memories, review and analytics.
4. **Demo data and verification.** Generated photographs, a seed script using the real upload process,
   browser workflows and screenshots.
5. **Documentation and CI.**
6. **Review with Code0.** Three questions about the finished code, leading to two fixes with tests.

The Git history is short, because the work was done in a few large steps. It has not been split up
afterwards to look longer.

## What changed along the way

- **Reading EXIF from WebP.** Passing the upload directly to Exifr failed for WebP. Sharp was already
  decoding every image, so it now supplies the EXIF block for all formats.
- **Dates.** A UTC timestamp alone would place some photographs on the wrong day. Local strings became the
  main record, and UTC is an optional extra.
- **Grouping.** Comparing each photograph with the one before it lets a journey grow without limit.
  Measuring from the first photograph fixed that. The cost is that an unusual first photograph can split
  a trip.
- **Turf.js.** Planned as optional, and left out because one small function was enough.
- **Blank maps.** Tests passed while the maps were invisible, because the page had no errors. Only looking
  at the result revealed it. Checking the rendered page became part of the process.
- **Running everything at once.** Client tests timed out beside the browser workflows. The code was fine;
  the processor was overloaded. They now run separately.
- **GPS markers and simultaneous deletion.** Code0 found that a missing N/S or E/W marker put a photograph in
  the wrong hemisphere, and that a memory could keep a photograph deleted at the same moment. Both are fixed.

## With more time

Session revocation, account deletion, real-device testing and image storage outside the database would
come first. See [PROPOSED_ISSUES.md](PROPOSED_ISSUES.md).
