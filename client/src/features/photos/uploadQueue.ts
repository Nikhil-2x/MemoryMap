import {
  API_PREFIX,
  DEFAULT_MAX_UPLOAD_BYTES,
  MAX_FILES_PER_BATCH,
  SUPPORTED_MIME_TYPES,
  type UploadResultDto,
} from '@memorymap/shared';
import { ApiError, networkError, unwrap } from '../../services/api';
import { formatBytes } from '../../utils/format';

export type UploadStatus = 'ready' | 'uploading' | 'done' | 'duplicate' | 'failed' | 'rejected';

export interface UploadItem {
  id: string;
  file: File;
  previewUrl: string;
  status: UploadStatus;
  /** 0 to 100. Stays at 100 while the server processes the image. */
  progress: number;
  message: string;
}

/** Quick feedback only. The server decides what the file really is. */
export function checkFile(file: File): string | null {
  if (!(SUPPORTED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return 'Not a JPEG, PNG or WebP image';
  }
  if (file.size > DEFAULT_MAX_UPLOAD_BYTES) {
    return `${formatBytes(file.size)} is over the ${formatBytes(DEFAULT_MAX_UPLOAD_BYTES)} limit`;
  }
  return null;
}

export function toUploadItems(files: File[], alreadyQueued: number) {
  const room = Math.max(0, MAX_FILES_PER_BATCH - alreadyQueued);
  const items = files.slice(0, room).map((file): UploadItem => {
    const problem = checkFile(file);
    return {
      id: crypto.randomUUID(),
      file,
      previewUrl: problem ? '' : URL.createObjectURL(file),
      status: problem ? 'rejected' : 'ready',
      progress: 0,
      message: problem ?? '',
    };
  });
  return { items, skipped: files.length - items.length };
}

/** XMLHttpRequest rather than fetch, because fetch cannot report upload progress. */
export function sendPhoto(
  file: File,
  retainGps: boolean,
  onProgress: (percent: number) => void,
): Promise<UploadResultDto> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    // Fields precede the file so the server has them when the file arrives.
    form.append('retainGps', String(retainGps));
    form.append('photo', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_PREFIX}/photos`);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      try {
        resolve(unwrap<UploadResultDto>(xhr.status, xhr.response));
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Upload failed'));
      }
    };
    xhr.onerror = () => reject(networkError());
    xhr.send(form);
  });
}

export function describeResult({ photo, gpsDiscarded }: UploadResultDto): string {
  const missing = [
    photo.dateSource === 'missing' && 'date',
    photo.locationSource === 'missing' && !gpsDiscarded && 'location',
  ].filter(Boolean);
  if (gpsDiscarded)
    return `Added. Its location was removed${missing.length ? ', and it has no date' : ''}`;
  return missing.length > 0
    ? `Added, with no ${missing.join(' or ')}`
    : 'Added with date and location';
}

export const isDuplicate = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'DUPLICATE_PHOTO';
