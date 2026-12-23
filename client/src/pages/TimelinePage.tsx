import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { DateRange } from '../components/common/DateRange';
import { inputClass } from '../components/common/Field';
import { EmptyState, ErrorState, GridSkeleton, PageHeader } from '../components/common/States';
import { PhotoGrid } from '../components/gallery/PhotoGrid';
import { TimelineDay } from '../components/timeline/TimelineDay';
import { toMonths } from '../features/photos/timeline';
import { useOpenUploader } from '../features/photos/uploadContext';
import { usePhotos, useTimeline, useTimelineIndex } from '../features/photos/usePhotos';
import { useFilters } from '../hooks/useFilters';
import { useOnVisible } from '../hooks/useOnVisible';
import { usePhotoLink } from '../hooks/usePhotoLink';
import { formatMonth, monthRange, plural } from '../utils/format';

const UNDATED_SHOWN = 12;

export default function TimelinePage() {
  const { get, set } = useFilters();
  const { openPhoto } = usePhotoLink();
  const openUploader = useOpenUploader();
  const [from, to] = [get('from'), get('to')];
  const sort = get('sort') === 'oldest' ? 'oldest' : 'newest';
  const timeline = useTimeline({ from, to, sort });
  const isFiltered = Boolean(from ?? to);
  const months = toMonths(timeline.data?.pages ?? []);
  const undatedCount = timeline.data?.pages[0]?.undatedCount ?? 0;
  const loadMore = () => {
    if (!timeline.isFetchingNextPage) void timeline.fetchNextPage();
  };
  const sentinel = useOnVisible<HTMLDivElement>(loadMore, timeline.hasNextPage);

  return (
    <>
      <PageHeader title="Timeline" />
      <div className="grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside
          aria-label="Timeline filters"
          className="space-y-6 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto lg:pr-2"
        >
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <DateRange from={from} to={to} onChange={set} />
            <label className="text-sm">
              Order
              <select
                value={sort}
                onChange={(event) => set({ sort: event.target.value })}
                className={`${inputClass} mt-1`}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
          </div>
          <MonthNavigation from={from} to={to} onSelect={set} />
        </aside>

        <div className="space-y-14">
          {timeline.error ? (
            <ErrorState error={timeline.error} onRetry={() => void timeline.refetch()} />
          ) : timeline.isPending ? (
            <GridSkeleton />
          ) : months.length === 0 ? (
            isFiltered ? (
              <EmptyState
                title="No photographs in this period"
                action={
                  <Button variant="secondary" onClick={() => set({ from: '', to: '' })}>
                    Show all dates
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title="No dated photographs yet"
                action={<Button onClick={openUploader}>Add photographs</Button>}
              >
                Photographs are arranged here by the day they were taken.
              </EmptyState>
            )
          ) : (
            months.map(({ month, days }) => (
              <section key={month} aria-label={formatMonth(month)}>
                <h2 className="mb-7 border-b border-line pb-3 text-2xl font-semibold">
                  {formatMonth(month)}
                </h2>
                <div className="space-y-10">
                  {days.map((day) => (
                    <TimelineDay key={day.date} day={day} onOpen={openPhoto} />
                  ))}
                </div>
              </section>
            ))
          )}
          {timeline.hasNextPage && (
            <div ref={sentinel} className="text-center">
              <Button variant="secondary" busy={timeline.isFetchingNextPage} onClick={loadMore}>
                Show more
              </Button>
            </div>
          )}
          {!isFiltered && !timeline.hasNextPage && undatedCount > 0 && (
            <Undated count={undatedCount} onOpen={openPhoto} />
          )}
        </div>
      </div>
    </>
  );
}

interface MonthNavigationProps {
  from: string | undefined;
  to: string | undefined;
  onSelect: (range: { from: string; to: string }) => void;
}

function MonthNavigation({ from, to, onSelect }: MonthNavigationProps) {
  const { data } = useTimelineIndex();
  if (!data || data.index.length === 0) return null;
  const item = (
    range: { from: string; to: string },
    label: string,
    count?: number,
    strong = false,
  ) => {
    const isCurrent = (from ?? '') === range.from && (to ?? '') === range.to;
    return (
      <button
        type="button"
        aria-current={isCurrent || undefined}
        onClick={() => onSelect(range)}
        className={`flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-2 text-left ${strong ? 'font-semibold' : ''} ${isCurrent ? 'bg-sage-wash text-sage-deep' : 'hover:bg-wash'}`}
      >
        {label}
        {count !== undefined && <span className="text-sm font-normal text-soft">{count}</span>}
      </button>
    );
  };
  return (
    <nav aria-label="Years and months" className="max-lg:max-h-52 max-lg:overflow-y-auto">
      {item({ from: '', to: '' }, 'All dates')}
      <ul>
        {data.index.map((year) => (
          <li key={year.year} className="mt-2">
            {item(
              { from: `${year.year}-01-01`, to: `${year.year}-12-31` },
              year.year,
              year.count,
              true,
            )}
            <ul className="pl-3">
              {year.months.map(({ month, count }) => (
                <li key={month}>
                  {item(monthRange(month), formatMonth(month, { year: undefined }), count)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Undated({ count, onOpen }: { count: number; onOpen: (id: string) => void }) {
  const { data } = usePhotos({ dated: 'no', limit: UNDATED_SHOWN });
  return (
    <section aria-label="Undated photographs">
      <h2 className="border-b border-line pb-3 text-2xl font-semibold">Undated</h2>
      <p className="mt-3 mb-6 text-soft">
        {plural(count, 'photograph')} with no capture date.{' '}
        <Link to="/review?show=date" className="font-medium text-sage-deep underline">
          Add dates
        </Link>
      </p>
      {data ? <PhotoGrid photos={data.photos} onOpen={onOpen} /> : <GridSkeleton count={4} />}
    </section>
  );
}
