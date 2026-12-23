import type { PhotoDto } from '@memorymap/shared';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { Pager } from '../components/common/Pager';
import { Photo } from '../components/common/Photo';
import { EmptyState, ErrorState, GridSkeleton, PageHeader } from '../components/common/States';
import { useSuggestions } from '../features/memories/useMemories';
import { MetadataEditor } from '../features/photos/MetadataEditor';
import { usePhotos } from '../features/photos/usePhotos';
import { useFilters } from '../hooks/useFilters';
import { formatDate, photoName, plural } from '../utils/format';

const TABS = [
  { value: 'any', label: 'All' },
  { value: 'location', label: 'No location' },
  { value: 'date', label: 'No date' },
  { value: 'both', label: 'Neither' },
];

export default function ReviewPage() {
  const { get, set } = useFilters();
  const show = TABS.find((tab) => tab.value === get('show'))?.value ?? 'any';
  const { data, error, refetch } = usePhotos({
    review: show,
    sort: 'uploaded-desc',
    page: get('page'),
  });
  const suggestions = useSuggestions();
  const [editing, setEditing] = useState<PhotoDto | null>(null);
  const suggestionCount = suggestions.data?.suggestions.length ?? 0;

  return (
    <>
      <PageHeader title="Needs review">
        Images from messaging apps and social media often arrive without a date or place. Add what
        you remember and they will join your map and timeline.
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label="Missing detail" className="flex flex-wrap gap-1">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={tab.value === show}
              onClick={() => set({ show: tab.value })}
              className={`min-h-10 rounded-md px-4 font-medium ${tab.value === show ? 'bg-ink text-paper' : 'text-soft hover:bg-wash'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {suggestionCount > 0 && (
          <Link to="/memories" className="font-medium text-sage-deep underline">
            {plural(suggestionCount, 'suggested memory', 'suggested memories')}
          </Link>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <GridSkeleton count={6} />
      ) : data.photos.length === 0 ? (
        <EmptyState title="Nothing to review">
          Every photograph in this list has the details it needs.
        </EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {data.photos.map((photo) => (
              <ReviewRow key={photo.id} photo={photo} onEdit={() => setEditing(photo)} />
            ))}
          </ul>
          <Pager pagination={data.pagination} onPage={(page) => set({ page: String(page) })} />
        </>
      )}
      {editing && <MetadataEditor photo={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ReviewRow({ photo, onEdit }: { photo: PhotoDto; onEdit: () => void }) {
  const noDate = photo.dateSource === 'missing';
  const noLocation = photo.locationSource === 'missing';
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
      <Photo id={photo.id} alt="" className="size-24 shrink-0 rounded-print object-cover" />
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate font-semibold">{photoName(photo)}</p>
        <p className="text-soft">
          {photo.capturedLocalDate ? `Taken ${formatDate(photo.capturedLocalDate)}` : 'Undated'}
          {photo.locationLabel && `, ${photo.locationLabel}`}
        </p>
        <p className="mt-1.5 flex flex-wrap gap-2 text-sm font-medium text-amber">
          {noDate && <span className="rounded bg-amber-wash px-2 py-0.5">Missing date</span>}
          {noLocation && (
            <span className="rounded bg-amber-wash px-2 py-0.5">Missing location</span>
          )}
        </p>
      </div>
      <Button
        variant="secondary"
        onClick={onEdit}
        aria-label={`Add details to ${photoName(photo)}`}
      >
        Add details
      </Button>
    </li>
  );
}
