import type { TimelineDayDto } from '@memorymap/shared';
import { Link } from 'react-router-dom';
import { formatDate, plural } from '../../utils/format';
import { PhotoGrid } from '../gallery/PhotoGrid';

export function TimelineDay({
  day,
  onOpen,
}: {
  day: TimelineDayDto;
  onOpen: (id: string) => void;
}) {
  const memories = new Map(
    day.photos.flatMap((photo) => photo.memories).map((item) => [item.id, item]),
  );
  return (
    <section className="grid gap-x-8 gap-y-3 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
      <div className="sm:sticky sm:top-6 sm:self-start">
        <h3 className="flex items-baseline gap-2 sm:block">
          <span className="text-3xl font-semibold sm:block">
            {formatDate(day.date, { month: undefined, year: undefined })}
          </span>
          <span className="text-soft">
            {formatDate(day.date, {
              weekday: 'long',
              day: undefined,
              month: undefined,
              year: undefined,
            })}
            <span className="sr-only">, {formatDate(day.date)}</span>
          </span>
        </h3>
        <p className="text-sm text-soft">{plural(day.count, 'photograph')}</p>
        {[...memories.values()].map((memory) => (
          <Link
            key={memory.id}
            to={`/memories/${memory.id}`}
            className="mt-1 block text-sm font-medium text-sage-deep underline"
          >
            {memory.title}
          </Link>
        ))}
      </div>
      <PhotoGrid photos={day.photos} onOpen={onOpen} />
    </section>
  );
}
