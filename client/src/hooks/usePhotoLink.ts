import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** The open photograph lives in ?photo=, so Back closes it and a reload keeps it. */
export function usePhotoLink() {
  const [params, setParams] = useSearchParams();
  const openPhoto = useCallback(
    (id: string) =>
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set('photo', id);
        return next;
      }),
    [setParams],
  );
  const closePhoto = useCallback(
    () =>
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.delete('photo');
        return next;
      }),
    [setParams],
  );
  return { openId: params.get('photo'), openPhoto, closePhoto };
}
