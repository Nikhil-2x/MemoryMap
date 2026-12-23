import type { MemorySource, MetadataSource, SupportedMimeType } from './constants';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  retainGps: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface MemoryRef {
  id: string;
  title: string;
}

export interface PhotoDto {
  id: string;
  title: string;
  notes: string;
  originalFilename: string;
  mimeType: SupportedMimeType;
  originalSize: number;
  width: number;
  height: number;
  /** Wall-clock values as the camera recorded them, with no timezone applied. */
  capturedLocalDate: string | null;
  capturedLocalTime: string | null;
  captureTimezoneOffset: string | null;
  /** Only present when the timezone offset is known. */
  capturedAtUtc: string | null;
  dateSource: MetadataSource;
  coordinates: Coordinates | null;
  locationLabel: string | null;
  locationSource: MetadataSource;
  cameraMake: string | null;
  cameraModel: string | null;
  isFavourite: boolean;
  memories: MemoryRef[];
  uploadedAt: string;
}

export interface UploadResultDto {
  photo: PhotoDto;
  /** True when the file held GPS data that was dropped at the user's request. */
  gpsDiscarded: boolean;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface PhotoPageDto {
  photos: PhotoDto[];
  pagination: Pagination;
}

export interface MapPhotoProperties {
  id: string;
  title: string;
  date: string | null;
  locationLabel: string | null;
}

export interface MapPhotoFeature {
  type: 'Feature';
  /** GeoJSON order: [longitude, latitude]. */
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: MapPhotoProperties;
}

export interface MapPhotosDto {
  type: 'FeatureCollection';
  features: MapPhotoFeature[];
  truncated: boolean;
}

export interface TimelineDayDto {
  date: string;
  /** All matching photographs on this date, even those on another page. */
  count: number;
  photos: PhotoDto[];
}

export interface TimelineYearDto {
  year: string;
  count: number;
  months: { month: string; count: number }[];
}

export interface TimelineDto {
  days: TimelineDayDto[];
  index: TimelineYearDto[];
  undatedCount: number;
  pagination: Pagination;
}

export interface MemoryDto {
  id: string;
  title: string;
  description: string;
  photoCount: number;
  startDate: string | null;
  endDate: string | null;
  coverPhotoId: string | null;
  creationSource: MemorySource;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryPageDto {
  memories: MemoryDto[];
  pagination: Pagination;
}

export interface SuggestionDto {
  id: string;
  kind: 'place-and-time' | 'time-only';
  suggestedTitle: string;
  reason: string;
  photoIds: string[];
  startDate: string;
  endDate: string;
  maxDistanceKm: number | null;
}

export interface SuggestionsDto {
  suggestions: SuggestionDto[];
  /** Dated photographs that matched nothing else and so are not suggested. */
  ungroupedCount: number;
  thresholds: { maxGapHours: number; maxDistanceKm: number; maxDurationDays: number };
}

export interface AnalyticsDto {
  totals: {
    photos: number;
    located: number;
    unlocated: number;
    undated: number;
    needsReview: number;
    favourites: number;
    memories: number;
  };
  firstDate: string | null;
  lastDate: string | null;
  byMonth: { month: string; count: number }[];
  topLabels: { label: string; count: number }[];
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: { path: string; message: string }[];
}

export type ApiResponse<T> = { success: true; data: T } | { success: false; error: ApiErrorBody };
