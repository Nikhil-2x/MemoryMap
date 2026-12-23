import type { AnalyticsDto } from '@memorymap/shared';
import { ImagePlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, buttonClass } from '../components/common/Button';
import { Photo } from '../components/common/Photo';
import { EmptyState, ErrorState, Loading } from '../components/common/States';
import { PhotoMap } from '../components/map/lazy';
import { useOverview } from '../features/analytics/useOverview';
import { useSession } from '../features/auth/useAuth';
import { MemoryCard } from '../features/memories/MemoryCard';
import { useMemories, useSuggestions } from '../features/memories/useMemories';
import { useOpenUploader } from '../features/photos/uploadContext';
import { useMapPhotos, usePhotos } from '../features/photos/usePhotos';
import { usePhotoLink } from '../hooks/usePhotoLink';
import { formatDate, formatRange, photoName, plural } from '../utils/format';

export default function OverviewPage() {
  const { data: user } = useSession();
  const overview = useOverview();
  const openUploader = useOpenUploader();

  if (overview.error)
    return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />;
  if (!overview.data) return <Loading />;

  const { totals, firstDate, lastDate } = overview.data;
  const firstName = user?.name.split(' ')[0];

  if (totals.photos === 0) {
    return (
      <>
        <h1 className="mb-8 text-3xl font-semibold sm:text-4xl">Welcome, {firstName}</h1>
        <EmptyState
          title="Your map is waiting for its first photograph"
          action={
            <Button onClick={openUploader}>
              <ImagePlus size={18} aria-hidden />
              Add photographs
            </Button>
          }
        >
          Photographs straight from a camera or phone usually hold the date and place they were
          taken. If yours do not, you can add both by hand.
        </EmptyState>
      </>
    );
  }

  return (
    <div className="space-y-14">
      <section>
        <h1 className="max-w-3xl text-3xl font-semibold sm:text-4xl">
          Welcome back, {firstName}. {plural(totals.photos, 'photograph')}
          {firstDate && lastDate && `, ${formatRange(firstDate, lastDate)}`}.
        </h1>
        <MapPreview />
      </section>
      <NextSteps totals={totals} />
      <RecentMemories />
      <Featured />
    </div>
  );
}

function MapPreview() {
  const { data } = useMapPhotos();
  const { openPhoto } = usePhotoLink();
  const navigate = useNavigate();
  if (!data) return <div className="mt-7 h-[26rem] animate-pulse rounded-xl bg-wash" />;
  if (data.features.length === 0) {
    return (
      <div className="mt-7">
        <EmptyState
          title="None of your photographs has a location yet"
          action={
            <Link to="/review?show=location" className={buttonClass()}>
              Add locations
            </Link>
          }
        />
      </div>
    );
  }
  return (
    <>
      <PhotoMap
        features={data.features}
        onSelectPhoto={openPhoto}
        onSelectGroup={() => void navigate('/map')}
        className="mt-7 h-[26rem] overflow-hidden rounded-xl"
      />
      <Link to="/map" className="mt-3 inline-block font-medium text-sage-deep underline">
        Open the full map
      </Link>
    </>
  );
}

/** Each figure is a link to the photographs behind it. */
function NextSteps({ totals }: { totals: AnalyticsDto['totals'] }) {
  const { data } = useSuggestions();
  const facts = [
    { value: totals.located, text: 'placed on the map', to: '/map' },
    {
      value: totals.memories,
      text: totals.memories === 1 ? 'saved memory' : 'saved memories',
      to: '/memories',
    },
    {
      value: data?.suggestions.length ?? 0,
      text: 'suggested memories',
      to: '/memories#suggestions-title',
    },
    { value: totals.needsReview, text: 'missing a date or location', to: '/review' },
  ];
  return (
    <ul className="grid grid-cols-2 gap-x-8 gap-y-6 border-y border-line py-6 lg:grid-cols-4">
      {facts.map((fact) => (
        <li key={fact.to}>
          <Link to={fact.to} className="group flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold">{fact.value}</span>
            <span className="text-soft group-hover:underline">{fact.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RecentMemories() {
  const { data } = useMemories({ limit: 3 });
  if (!data || data.memories.length === 0) return null;
  return (
    <section>
      <h2 className="mb-5 text-2xl font-semibold">Recent memories</h2>
      <ul className="grid gap-6 sm:grid-cols-3">
        {data.memories.map((memory) => (
          <li key={memory.id}>
            <MemoryCard memory={memory} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The latest favourite, or the latest photograph when there are no favourites. */
function Featured() {
  const favourites = usePhotos({ favourite: 'yes', limit: 1 });
  const none = favourites.data?.photos.length === 0;
  const latest = usePhotos({ limit: 1 }, none);
  const { openPhoto } = usePhotoLink();
  const photo = favourites.data?.photos[0] ?? latest.data?.photos[0];
  if (!photo) return null;
  return (
    <section>
      <h2 className="mb-5 text-2xl font-semibold">
        {none ? 'Your latest photograph' : 'A favourite'}
      </h2>
      <button type="button" onClick={() => openPhoto(photo.id)} className="block w-full text-left">
        <Photo
          id={photo.id}
          variant="preview"
          alt={photoName(photo)}
          className="max-h-[34rem] min-h-60 w-full rounded-print object-cover"
        />
        <span className="mt-3 block text-lg font-semibold">{photoName(photo)}</span>
        <span className="text-soft">
          {photo.capturedLocalDate ? formatDate(photo.capturedLocalDate) : 'Undated'}
          {photo.locationLabel && `, ${photo.locationLabel}`}
        </span>
      </button>
    </section>
  );
}
