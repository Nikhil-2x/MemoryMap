import type { AnalyticsDto } from '@memorymap/shared';
import { Button } from '../components/common/Button';
import { EmptyState, ErrorState, Loading, PageHeader } from '../components/common/States';
import { MonthChart } from '../features/analytics/MonthChart';
import { useOverview } from '../features/analytics/useOverview';
import { useOpenUploader } from '../features/photos/uploadContext';

export default function AnalyticsPage() {
  const { data, error, refetch } = useOverview();
  const openUploader = useOpenUploader();
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Loading label="Counting photographs" />;
  const { totals } = data;

  return (
    <>
      <PageHeader title="Analytics">Counted from the photographs in your collection.</PageHeader>
      {totals.photos === 0 ? (
        <EmptyState
          title="Nothing to count yet"
          action={<Button onClick={openUploader}>Add photographs</Button>}
        >
          Charts appear once your collection has photographs.
        </EmptyState>
      ) : (
        <div className="space-y-14">
          <dl className="grid grid-cols-2 gap-x-8 gap-y-6 border-y border-line py-6 lg:grid-cols-4">
            <Figure label="Photographs" value={totals.photos} />
            <Figure label="With a location" value={totals.located} />
            <Figure label="Without a date" value={totals.undated} />
            <Figure label="Saved memories" value={totals.memories} />
          </dl>
          {data.byMonth.length > 0 ? (
            <MonthChart byMonth={data.byMonth} />
          ) : (
            <p className="rounded-lg bg-wash px-5 py-6 text-soft">
              None of your photographs has a date, so there is no chart by month yet.
            </p>
          )}
          <div className="grid gap-12 lg:grid-cols-2">
            <Located totals={totals} />
            <Places labels={data.topLabels} />
          </div>
        </div>
      )}
    </>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-soft">{label}</dt>
      <dd className="text-3xl font-semibold">{value.toLocaleString('en-GB')}</dd>
    </div>
  );
}

function Located({ totals }: { totals: AnalyticsDto['totals'] }) {
  const percent = Math.round((totals.located / totals.photos) * 100);
  return (
    <section>
      <h2 className="mb-5 text-2xl font-semibold">On the map</h2>
      <div className="flex h-5 gap-0.5" aria-hidden>
        {totals.located > 0 && (
          <span className="rounded-l bg-sage last:rounded-r" style={{ flexGrow: totals.located }} />
        )}
        {totals.unlocated > 0 && (
          <span
            className="rounded-r bg-[#b9c4bb] first:rounded-l"
            style={{ flexGrow: totals.unlocated }}
          />
        )}
      </div>
      <ul className="mt-4 space-y-1">
        <li className="flex items-center gap-2.5">
          <span aria-hidden className="size-3 rounded-sm bg-sage" />
          {totals.located} with a location ({percent}%)
        </li>
        <li className="flex items-center gap-2.5">
          <span aria-hidden className="size-3 rounded-sm bg-[#b9c4bb]" />
          {totals.unlocated} without ({100 - percent}%)
        </li>
      </ul>
    </section>
  );
}

function Places({ labels }: { labels: AnalyticsDto['topLabels'] }) {
  const most = labels[0]?.count ?? 1;
  return (
    <section>
      <h2 className="mb-5 text-2xl font-semibold">Places you named most</h2>
      {labels.length === 0 ? (
        <p className="text-soft">Give photographs a place name to see it counted here.</p>
      ) : (
        <ul className="space-y-3">
          {labels.map(({ label, count }) => (
            <li key={label} className="grid grid-cols-[8rem_1fr_2.5rem] items-center gap-3">
              <span className="truncate" title={label}>
                {label}
              </span>
              <span
                aria-hidden
                className="h-4 rounded-r bg-sage"
                style={{ width: `${(count / most) * 100}%` }}
              />
              <span className="text-right tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
