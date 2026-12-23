export const API_PREFIX = '/api/v1';

export const SUPPORTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type SupportedMimeType = (typeof SUPPORTED_MIME_TYPES)[number];

export const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_BATCH = 10;
export const MAX_PHOTOS_PER_MEMORY = 1000;
export const MAX_MEMORIES_PER_MERGE = 10;

/** Where a date or location value came from. Shown to the user next to the value. */
export const METADATA_SOURCES = ['exif', 'manual', 'missing'] as const;
export type MetadataSource = (typeof METADATA_SOURCES)[number];

export const MEMORY_SOURCES = ['manual', 'suggestion', 'merge'] as const;
export type MemorySource = (typeof MEMORY_SOURCES)[number];

/**
 * Memory grouping heuristics. These are product decisions, not scientific
 * thresholds: see docs/ALGORITHMS.md.
 */
export const GROUPING_DEFAULTS = {
  maxGapHours: 48,
  maxDistanceKm: 50,
  maxDurationDays: 7,
} as const;
