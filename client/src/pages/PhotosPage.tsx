import type { PhotoPageDto } from '@memorymap/shared';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '../components/common/Button';
import { DateRange } from '../components/common/DateRange';
import { inputClass } from '../components/common/Field';
import { Pager } from '../components/common/Pager';
import { EmptyState, ErrorState, GridSkeleton, PageHeader } from '../components/common/States';
import { PhotoGrid } from '../components/gallery/PhotoGrid';
import { MemorySelect } from '../features/memories/MemorySelect';
import { useOpenUploader } from '../features/photos/uploadContext';
import { usePhotos } from '../features/photos/usePhotos';
import { useDebounced } from '../hooks/useDebounced';
import { useFilters } from '../hooks/useFilters';
import { usePhotoLink } from '../hooks/usePhotoLink';
import { plural } from '../utils/format';

const FILTERS = ['q', 'from', 'to', 'located', 'memory', 'favourite'];

export default function PhotosPage() {
  const { get, set } = useFilters();
  const { openPhoto } = usePhotoLink();
  const isFiltered = FILTERS.some((key) => get(key));
  const { data, error, refetch } = usePhotos({
    q: get('q'),
    from: get('from'),
    to: get('to'),
    located: get('located'),
    memoryId: get('memory'),
    favourite: get('favourite'),
    sort: get('sort'),
    page: get('page'),
  });
  // The search box owns its text while typing. A new id replaces it with an empty one;
  // reading the address here instead would be too early, as it updates a moment later.
  const [searchBox, setSearchBox] = useState({ id: 0, text: get('q') ?? '' });
  const clear = () => {
    set(Object.fromEntries(FILTERS.map((key) => [key, undefined])));
    setSearchBox({ id: searchBox.id + 1, text: '' });
  };

  return (
    <>
      <PageHeader title="All photos">
        {data && plural(data.pagination.total, 'photograph')}
      </PageHeader>

      <div
        role="search"
        className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-[1.6fr_repeat(5,1fr)]"
      >
        <SearchBox key={searchBox.id} initial={searchBox.text} onSearch={(q) => set({ q })} />
        <DateRange from={get('from')} to={get('to')} onChange={set} />
        <label className="text-sm">
          Location
          <select
            value={get('located') ?? ''}
            onChange={(event) => set({ located: event.target.value })}
            className={`${inputClass} mt-1`}
          >
            <option value="">Any</option>
            <option value="yes">On the map</option>
            <option value="no">No location</option>
          </select>
        </label>
        <MemorySelect value={get('memory')} onChange={(memory) => set({ memory })} />
        <label className="text-sm">
          Order
          <select
            value={get('sort') ?? 'captured-desc'}
            onChange={(event) => set({ sort: event.target.value })}
            className={`${inputClass} mt-1`}
          >
            <option value="captured-desc">Newest taken</option>
            <option value="captured-asc">Oldest taken</option>
            <option value="uploaded-desc">Latest upload</option>
          </select>
        </label>
        <div className="col-span-full flex min-h-10 flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={get('favourite') === 'yes'}
              onChange={(event) => set({ favourite: event.target.checked ? 'yes' : '' })}
              className="size-4 accent-sage"
            />
            Favourites only
          </label>
          {isFiltered && (
            <Button variant="quiet" onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <Results
          data={data}
          isFiltered={isFiltered}
          onOpen={openPhoto}
          onClear={clear}
          onPage={(page) => {
            set({ page: String(page) });
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </>
  );
}

function SearchBox({ initial, onSearch }: { initial: string; onSearch: (text: string) => void }) {
  const [text, setText] = useState(initial);
  const settled = useDebounced(text.trim());
  const sent = useRef(initial);
  const search = useEffectEvent(onSearch);
  useEffect(() => {
    if (settled === sent.current) return;
    sent.current = settled;
    search(settled);
  }, [settled]);
  return (
    <label className="text-sm max-xl:col-span-2">
      Search
      <input
        type="search"
        value={text}
        maxLength={100}
        placeholder="Title, filename or place"
        onChange={(event) => setText(event.target.value)}
        className={`${inputClass} mt-1`}
      />
    </label>
  );
}

interface ResultsProps {
  data: PhotoPageDto | undefined;
  isFiltered: boolean;
  onOpen: (id: string) => void;
  onClear: () => void;
  onPage: (page: number) => void;
}

function Results({ data, isFiltered, onOpen, onClear, onPage }: ResultsProps) {
  const openUploader = useOpenUploader();
  if (!data) return <GridSkeleton />;
  if (data.photos.length === 0) {
    return isFiltered ? (
      <EmptyState
        title="No photographs match these filters"
        action={
          <Button variant="secondary" onClick={onClear}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        title="Your collection is empty"
        action={<Button onClick={openUploader}>Add photographs</Button>}
      >
        Add JPEG, PNG or WebP images to begin.
      </EmptyState>
    );
  }
  return (
    <>
      <PhotoGrid photos={data.photos} onOpen={onOpen} />
      <Pager pagination={data.pagination} onPage={onPage} />
    </>
  );
}
