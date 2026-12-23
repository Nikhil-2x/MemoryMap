import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Dialog } from '../../components/common/Dialog';
import { inputClass } from '../../components/common/Field';
import { Pager } from '../../components/common/Pager';
import { ErrorState, GridSkeleton } from '../../components/common/States';
import { PhotoGrid } from '../../components/gallery/PhotoGrid';
import { useDebounced } from '../../hooks/useDebounced';
import { plural } from '../../utils/format';
import { usePhotos } from './usePhotos';

interface PhotoPickerProps {
  title: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: (ids: string[]) => void;
  onClose: () => void;
}

/** Selects photographs across pages of the collection. */
export function PhotoPicker({
  title,
  confirmLabel,
  busy = false,
  onConfirm,
  onClose,
}: PhotoPickerProps) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, refetch } = usePhotos({ q: useDebounced(search.trim()), page, limit: 24 });

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Dialog title={title} onClose={onClose} size="large">
      <input
        type="search"
        aria-label="Search photographs"
        placeholder="Search by title, filename or place"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        className={`${inputClass} mb-5 max-w-md`}
      />
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <GridSkeleton />
      ) : data.photos.length === 0 ? (
        <p className="py-10 text-center text-soft">No photographs match.</p>
      ) : (
        <>
          <PhotoGrid photos={data.photos} selected={selected} onOpen={toggle} />
          <Pager pagination={data.pagination} onPage={setPage} />
        </>
      )}
      <div className="sticky -bottom-5 -mx-5 mt-6 -mb-5 flex items-center justify-between gap-4 border-t border-line bg-paper px-5 py-3">
        <span aria-live="polite" className="text-soft">
          {plural(selected.size, 'photograph')} selected
        </span>
        <Button busy={busy} disabled={selected.size === 0} onClick={() => onConfirm([...selected])}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
