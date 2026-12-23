import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Keeps filters in the address bar, so a filtered view can be reloaded or bookmarked. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const get = useCallback((key: string) => params.get(key) ?? undefined, [params]);

  /** Applies changes; an empty value removes the filter. Any change returns to page one. */
  const set = useCallback(
    (changes: Record<string, string | undefined>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (!('page' in changes)) next.delete('page');
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  return { get, set };
}
