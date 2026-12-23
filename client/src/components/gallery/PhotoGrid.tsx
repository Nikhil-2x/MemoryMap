import type { PhotoDto } from '@memorymap/shared';
import { CalendarOff, Check, Heart, MapPinOff } from 'lucide-react';
import { formatDate, photoName } from '../../utils/format';
import { Photo } from '../common/Photo';

interface PhotoGridProps {
  photos: PhotoDto[];
  onOpen: (id: string) => void;
  /** When set, clicking toggles selection. */
  selected?: ReadonlySet<string> | undefined;
}

/** A tight contact sheet. Icons mark missing details without covering the image. */
export function PhotoGrid({ photos, onOpen, selected }: PhotoGridProps) {
  return (
    <ul className="photo-grid">
      {photos.map((photo) => {
        const isSelected = selected?.has(photo.id) ?? false;
        return (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => onOpen(photo.id)}
              aria-pressed={selected ? isSelected : undefined}
              className="group block w-full text-left"
            >
              <span className="relative block overflow-hidden rounded-print">
                <Photo
                  id={photo.id}
                  alt=""
                  className={`aspect-square w-full object-cover transition-opacity group-hover:opacity-90 ${isSelected ? 'opacity-60' : ''}`}
                />
                {isSelected && (
                  <span className="absolute top-2 left-2 grid size-7 place-items-center rounded-full bg-sage text-white">
                    <Check size={17} aria-hidden />
                  </span>
                )}
                <span className="absolute right-1.5 bottom-1.5 flex gap-1">
                  {photo.dateSource === 'missing' && <Badge label="No date" icon={CalendarOff} />}
                  {photo.locationSource === 'missing' && (
                    <Badge label="No location" icon={MapPinOff} />
                  )}
                  {photo.isFavourite && <Badge label="Favourite" icon={Heart} />}
                </span>
              </span>
              <span className="mt-1.5 block truncate text-sm font-medium">{photoName(photo)}</span>
              <span className="block truncate text-sm text-soft">
                {photo.capturedLocalDate
                  ? formatDate(photo.capturedLocalDate, { month: 'short' })
                  : 'Undated'}
                {photo.locationLabel && `, ${photo.locationLabel}`}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Badge({ label, icon: Icon }: { label: string; icon: typeof Heart }) {
  return (
    <span
      title={label}
      className="grid size-6 place-items-center rounded-full bg-ink/75 text-white"
    >
      <Icon size={13} aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}
