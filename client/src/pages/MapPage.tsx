import type { MapPhotoFeature } from '@memorymap/shared';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, buttonClass } from '../components/common/Button';
import { DateRange } from '../components/common/DateRange';
import { Photo } from '../components/common/Photo';
import { EmptyState, ErrorState, Loading } from '../components/common/States';
import { PhotoMap } from '../components/map/lazy';
import { MemorySelect } from '../features/memories/MemorySelect';
import { useOpenUploader } from '../features/photos/uploadContext';
import { useMapPhotos } from '../features/photos/usePhotos';
import { useFilters } from '../hooks/useFilters';
import { usePhotoLink } from '../hooks/usePhotoLink';
import { formatDate, plural } from '../utils/format';

const LIST_STEP = 60;

export default function MapPage() {
  const { get, set } = useFilters();
  const { openPhoto } = usePhotoLink();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [groupIds, setGroupIds] = useState<ReadonlySet<string> | null>(null);
  const [listed, setListed] = useState(LIST_STEP);
  const [from, to, memoryId] = [get('from'), get('to'), get('memory')];
  const { data, error, refetch } = useMapPhotos({ from, to, memoryId });

  const changeFilters = (changes: Record<string, string | undefined>) => {
    set(changes);
    setGroupIds(null);
    setSelectedId(null);
    setListed(LIST_STEP);
  };

  const features = data?.features ?? [];
  const visible = groupIds ? features.filter((item) => groupIds.has(item.properties.id)) : features;
  const isFiltered = Boolean(from ?? to ?? memoryId);

  return (
    <div className="flex h-[calc(100dvh-3.8rem)] flex-col md:h-dvh lg:flex-row-reverse">
      <h1 className="sr-only">Memory map</h1>
      <div className="relative min-h-[45%] flex-1">
        {error ? (
          <div className="p-6">
            <ErrorState error={error} onRetry={() => void refetch()} />
          </div>
        ) : !data ? (
          <Loading label="Loading map" />
        ) : features.length === 0 ? (
          <NothingLocated isFiltered={isFiltered} />
        ) : (
          <PhotoMap
            features={features}
            selectedId={selectedId}
            onSelectPhoto={(id) => {
              setSelectedId(id);
              setGroupIds(new Set([id]));
            }}
            onSelectGroup={(ids) => {
              setSelectedId(null);
              setGroupIds(new Set(ids));
            }}
            className="size-full"
          />
        )}
      </div>

      <section
        aria-label="Photographs on the map"
        className="flex min-h-0 flex-1 flex-col border-line max-lg:border-t lg:w-88 lg:flex-none lg:border-r"
      >
        <div className="grid grid-cols-2 gap-3 border-b border-line p-4">
          <DateRange from={from} to={to} onChange={changeFilters} />
          <div className="col-span-2">
            <MemorySelect value={memoryId} onChange={(memory) => changeFilters({ memory })} />
          </div>
        </div>
        <div className="flex min-h-12 items-center justify-between gap-3 px-4 pt-2">
          <p aria-live="polite" className="font-medium">
            {groupIds
              ? `${plural(visible.length, 'photograph')} here`
              : `${plural(visible.length, 'photograph')} on the map`}
          </p>
          {groupIds && (
            <Button
              variant="quiet"
              onClick={() => {
                setGroupIds(null);
                setSelectedId(null);
              }}
            >
              List all
            </Button>
          )}
        </div>
        {data?.truncated && (
          <p className="px-4 text-sm text-amber">
            Showing the 5,000 most recent. Use the dates to see earlier ones.
          </p>
        )}
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {visible.slice(0, listed).map((feature) => (
            <MapRow
              key={feature.properties.id}
              feature={feature}
              isSelected={feature.properties.id === selectedId}
              onSelect={() => setSelectedId(feature.properties.id)}
              onOpen={() => openPhoto(feature.properties.id)}
            />
          ))}
          {visible.length > listed && (
            <li className="p-2">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => setListed(listed + LIST_STEP)}
              >
                Show more
              </Button>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}

function NothingLocated({ isFiltered }: { isFiltered: boolean }) {
  const openUploader = useOpenUploader();
  return (
    <div className="grid h-full place-items-center p-6">
      {isFiltered ? (
        <EmptyState title="No located photographs match these filters">
          Try a wider date range or another memory.
        </EmptyState>
      ) : (
        <EmptyState
          title="No photographs on the map yet"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={openUploader}>Add photographs</Button>
              <Link to="/review?show=location" className={buttonClass('secondary')}>
                Add locations by hand
              </Link>
            </div>
          }
        >
          A photograph appears here when its file holds a GPS position, or when you place it
          yourself.
        </EmptyState>
      )}
    </div>
  );
}

interface MapRowProps {
  feature: MapPhotoFeature;
  isSelected: boolean;
  onSelect: () => void;
  onOpen: () => void;
}

function MapRow({ feature, isSelected, onSelect, onOpen }: MapRowProps) {
  const { id, title, date, locationLabel } = feature.properties;
  return (
    <li className={`flex items-center rounded-md ${isSelected ? 'bg-sage-wash' : 'hover:bg-wash'}`}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left"
      >
        <Photo id={id} alt="" className="size-14 shrink-0 rounded-print object-cover" />
        <span className="min-w-0">
          <span className="block truncate font-medium">{title}</span>
          <span className="block truncate text-sm text-soft">
            {date ? formatDate(date, { month: 'short' }) : 'Undated'}
            {locationLabel && `, ${locationLabel}`}
          </span>
        </span>
      </button>
      {isSelected && (
        <Button variant="quiet" className="mr-1 shrink-0" onClick={onOpen}>
          Open
        </Button>
      )}
    </li>
  );
}
