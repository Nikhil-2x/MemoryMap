import type { MemoryDto } from '@memorymap/shared';
import { Link } from 'react-router-dom';
import { Photo } from '../../components/common/Photo';
import { formatRange, plural } from '../../utils/format';

export function MemoryCard({ memory }: { memory: MemoryDto }) {
  return (
    <Link to={`/memories/${memory.id}`} className="group block">
      {memory.coverPhotoId ? (
        <Photo
          id={memory.coverPhotoId}
          alt=""
          className="aspect-4/3 w-full rounded-print object-cover transition-opacity group-hover:opacity-90"
        />
      ) : (
        <span className="grid aspect-4/3 place-items-center rounded-print bg-wash text-soft">
          No photographs
        </span>
      )}
      <h3 className="mt-3 text-lg leading-snug font-semibold group-hover:underline">
        {memory.title}
      </h3>
      <p className="text-soft">
        {formatRange(memory.startDate, memory.endDate)}, {plural(memory.photoCount, 'photograph')}
      </p>
    </Link>
  );
}
