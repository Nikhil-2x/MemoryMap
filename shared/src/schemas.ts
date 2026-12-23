import * as z from 'zod';
import {
  GROUPING_DEFAULTS,
  MAX_MEMORIES_PER_MERGE,
  MAX_PHOTOS_PER_MEMORY,
  MEMORY_SOURCES,
} from './constants';
import { isLocalDate, isLocalTime, isUtcOffset } from './dates';

/* ---------------------------------------------------------------- shared */

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
export const localDateSchema = z.string().refine(isLocalDate, 'Enter a valid date (YYYY-MM-DD)');
export const localTimeSchema = z.string().refine(isLocalTime, 'Enter a valid time (HH:mm:ss)');
export const utcOffsetSchema = z.string().refine(isUtcOffset, 'Enter a UTC offset such as +05:30');

/** Zero is a legitimate latitude and longitude, so only the range is checked. */
export const coordinatesSchema = z.object({
  latitude: z.number().min(-90, 'Latitude must be -90 to 90').max(90, 'Latitude must be -90 to 90'),
  longitude: z
    .number()
    .min(-180, 'Longitude must be -180 to 180')
    .max(180, 'Longitude must be -180 to 180'),
});

const pageSchema = z.coerce.number().int().min(1).max(10_000).default(1);
const limitSchema = (fallback: number) => z.coerce.number().int().min(1).max(100).default(fallback);

const dateRange = { from: localDateSchema.optional(), to: localDateSchema.optional() };
const inOrder = (value: { from?: string | undefined; to?: string | undefined }) =>
  !value.from || !value.to || value.from <= value.to;
const inOrderError = { message: 'The start date must not be after the end date', path: ['from'] };

/* ------------------------------------------------------------------ auth */

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Enter a valid email address'));

/** bcrypt ignores everything after 72 bytes, so longer passwords are refused. */
const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number')
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Use at most 72 bytes');

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Use at most 80 characters'),
  email: emailSchema,
  password: passwordSchema,
});
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(200),
});
export const preferencesSchema = z.object({ retainGps: z.boolean() });

/* ---------------------------------------------------------------- photos */

export const uploadFieldsSchema = z.object({
  retainGps: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export const PHOTO_SORTS = ['captured-desc', 'captured-asc', 'uploaded-desc'] as const;

export const photoQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    ...dateRange,
    located: z.enum(['yes', 'no']).optional(),
    dated: z.enum(['yes', 'no']).optional(),
    favourite: z.enum(['yes']).optional(),
    review: z.enum(['any', 'location', 'date', 'both']).optional(),
    memoryId: objectIdSchema.optional(),
    sort: z.enum(PHOTO_SORTS).default('captured-desc'),
    page: pageSchema,
    limit: limitSchema(24),
  })
  .refine(inOrder, inOrderError);

export const photoDetailsSchema = z
  .object({
    title: z.string().trim().max(120, 'Use at most 120 characters'),
    notes: z.string().trim().max(2000, 'Use at most 2000 characters'),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide a title or notes');

/** Each key is optional. Sending null clears the stored value. */
export const photoMetadataSchema = z
  .object({
    capture: z
      .object({
        date: localDateSchema,
        time: localTimeSchema.nullish(),
        timezoneOffset: utcOffsetSchema.nullish(),
      })
      .refine((value) => !value.timezoneOffset || value.time, {
        message: 'A UTC offset needs a time',
        path: ['time'],
      })
      .nullable(),
    coordinates: coordinatesSchema.nullable(),
    locationLabel: z.string().trim().max(120, 'Use at most 120 characters').nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one metadata change');

export const favouriteSchema = z.object({ isFavourite: z.boolean() });

/* ------------------------------------------------------- map and timeline */

export const mapQuerySchema = z
  .object({ ...dateRange, memoryId: objectIdSchema.optional() })
  .refine(inOrder, inOrderError);

export const timelineQuerySchema = z
  .object({
    ...dateRange,
    sort: z.enum(['newest', 'oldest']).default('newest'),
    page: pageSchema,
    limit: limitSchema(40),
  })
  .refine(inOrder, inOrderError);

/* -------------------------------------------------------------- memories */

const memoryTitleSchema = z
  .string()
  .trim()
  .min(1, 'Give the memory a title')
  .max(120, 'Use at most 120 characters');
const descriptionSchema = z.string().trim().max(2000, 'Use at most 2000 characters');
const photoIdsSchema = z.array(objectIdSchema).max(MAX_PHOTOS_PER_MEMORY);

export const createMemorySchema = z.object({
  title: memoryTitleSchema,
  description: descriptionSchema.optional(),
  photoIds: photoIdsSchema.min(1, 'Choose at least one photograph'),
  creationSource: z.enum(MEMORY_SOURCES).exclude(['merge']).default('manual'),
});

export const updateMemorySchema = z
  .object({
    title: memoryTitleSchema,
    description: descriptionSchema,
    addPhotoIds: photoIdsSchema,
    removePhotoIds: photoIdsSchema,
    coverPhotoId: objectIdSchema,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one change');

export const mergeMemoriesSchema = z.object({
  title: memoryTitleSchema,
  memoryIds: z
    .array(objectIdSchema)
    .max(MAX_MEMORIES_PER_MERGE)
    .refine((ids) => new Set(ids).size >= 2, 'Choose at least two different memories'),
});

export const memoryQuerySchema = z.object({ page: pageSchema, limit: limitSchema(24) });

export const suggestionQuerySchema = z.object({
  maxGapHours: z.coerce.number().min(1).max(168).default(GROUPING_DEFAULTS.maxGapHours),
  maxDistanceKm: z.coerce.number().min(1).max(500).default(GROUPING_DEFAULTS.maxDistanceKm),
  maxDurationDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(31)
    .default(GROUPING_DEFAULTS.maxDurationDays),
});

export const idParamsSchema = z.object({ id: objectIdSchema });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PhotoQuery = z.infer<typeof photoQuerySchema>;
export type PhotoDetailsInput = z.infer<typeof photoDetailsSchema>;
export type PhotoMetadataInput = z.infer<typeof photoMetadataSchema>;
export type MapQuery = z.infer<typeof mapQuerySchema>;
export type TimelineQuery = z.infer<typeof timelineQuerySchema>;
export type CreateMemoryInput = z.input<typeof createMemorySchema>;
export type UpdateMemoryInput = z.infer<typeof updateMemorySchema>;
export type MergeMemoriesInput = z.infer<typeof mergeMemoriesSchema>;
export type MemoryQuery = z.infer<typeof memoryQuerySchema>;
export type GroupingOptions = z.infer<typeof suggestionQuerySchema>;
