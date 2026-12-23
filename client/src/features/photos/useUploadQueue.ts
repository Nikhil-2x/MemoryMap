import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../services/api';
import { refreshCollection } from '../../services/queryClient';
import {
  describeResult,
  isDuplicate,
  sendPhoto,
  toUploadItems,
  type UploadItem,
} from './uploadQueue';

const CONCURRENT_UPLOADS = 2;

/** Sends each file in its own request, so one failure never affects the others. */
export function useUploadQueue() {
  const client = useQueryClient();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [running, setRunning] = useState(false);

  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  }, [items]);
  // Object URLs hold the whole file in memory until they are revoked.
  useEffect(() => () => latest.current.forEach((item) => URL.revokeObjectURL(item.previewUrl)), []);

  const update = useCallback((id: string, changes: Partial<UploadItem>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }, []);

  /** Returns how many files did not fit in the batch. */
  const add = useCallback((files: File[]): number => {
    const { items: added, skipped } = toUploadItems(files, latest.current.length);
    setItems((current) => [...current, ...added]);
    return skipped;
  }, []);

  const remove = useCallback((id: string) => {
    setItems((current) =>
      current.filter((item) => {
        if (item.id === id) URL.revokeObjectURL(item.previewUrl);
        return item.id !== id;
      }),
    );
  }, []);

  const start = useCallback(
    async (retainGps: boolean) => {
      const pending = latest.current.filter(
        (item) => item.status === 'ready' || item.status === 'failed',
      );
      setRunning(true);
      const worker = async () => {
        for (let item = pending.shift(); item; item = pending.shift()) {
          const { id, file } = item;
          update(id, { status: 'uploading', progress: 0, message: '' });
          try {
            const result = await sendPhoto(file, retainGps, (progress) => update(id, { progress }));
            update(id, { status: 'done', progress: 100, message: describeResult(result) });
          } catch (error) {
            update(id, {
              status: isDuplicate(error) ? 'duplicate' : 'failed',
              message: errorMessage(error),
            });
          }
        }
      };
      await Promise.all(Array.from({ length: CONCURRENT_UPLOADS }, worker));
      setRunning(false);
      await refreshCollection(client);
    },
    [client, update],
  );

  return { items, running, add, remove, start };
}
