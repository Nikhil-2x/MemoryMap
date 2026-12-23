import type { PhotoDto } from '@memorymap/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Heart, PencilLine, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Link } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Dialog } from '../../components/common/Dialog';
import { Field } from '../../components/common/Field';
import { Photo } from '../../components/common/Photo';
import { ErrorState, Loading } from '../../components/common/States';
import { useToast } from '../../components/common/toast';
import { LocationPicker } from '../../components/map/lazy';
import { errorMessage } from '../../services/api';
import {
  formatBytes,
  formatCoordinates,
  formatDate,
  formatInstant,
  photoName,
  SOURCE_LABELS,
} from '../../utils/format';
import { MetadataEditor } from './MetadataEditor';
import { useDeletePhoto, usePhoto, useSetFavourite, useUpdateDetails } from './usePhotos';

export function PhotoDetail({ photoId, onClose }: { photoId: string; onClose: () => void }) {
  const { data: photo, error, refetch } = usePhoto(photoId);
  return (
    <Dialog title={photo ? photoName(photo) : 'Photograph'} onClose={onClose} size="large">
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : photo ? (
        <PhotoDetailBody key={photo.id} photo={photo} onClose={onClose} />
      ) : (
        <Loading label="Loading photograph" />
      )}
    </Dialog>
  );
}

function PhotoDetailBody({ photo, onClose }: { photo: PhotoDto; onClose: () => void }) {
  const notify = useToast();
  const [open, setOpen] = useState<'metadata' | 'delete' | null>(null);
  const favourite = useSetFavourite();
  const remove = useDeletePhoto();
  const camera = [photo.cameraMake, photo.cameraModel].filter(Boolean).join(' ');

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(20rem,1fr)]">
      <div>
        <Photo
          id={photo.id}
          variant="preview"
          alt={photoName(photo)}
          className="max-h-[72dvh] min-h-40 w-full rounded-print object-contain"
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            aria-pressed={photo.isFavourite}
            busy={favourite.isPending}
            onClick={() =>
              favourite.mutate(
                { id: photo.id, isFavourite: !photo.isFavourite },
                { onError: (error) => notify(errorMessage(error), 'error') },
              )
            }
          >
            <Heart size={17} aria-hidden fill={photo.isFavourite ? 'currentColor' : 'none'} />
            {photo.isFavourite ? 'Favourite' : 'Add to favourites'}
          </Button>
          <Button variant="secondary" onClick={() => setOpen('metadata')}>
            <PencilLine size={17} aria-hidden />
            Edit date and location
          </Button>
          <Button variant="dangerOutline" onClick={() => setOpen('delete')}>
            <Trash2 size={17} aria-hidden />
            Delete
          </Button>
        </div>
      </div>

      <div className="space-y-7">
        <dl className="space-y-4">
          <Fact label="Taken" source={SOURCE_LABELS[photo.dateSource]}>
            {photo.capturedLocalDate ? (
              <>
                {formatDate(photo.capturedLocalDate)}
                {photo.capturedLocalTime && ` at ${photo.capturedLocalTime.slice(0, 5)}`}
                {photo.capturedLocalTime &&
                  ` (${photo.captureTimezoneOffset ? `UTC${photo.captureTimezoneOffset}` : 'local time, timezone unknown'})`}
              </>
            ) : (
              'Undated'
            )}
          </Fact>
          <Fact label="Location" source={SOURCE_LABELS[photo.locationSource]}>
            {photo.locationLabel}
            {photo.coordinates && (
              <span className="block">{formatCoordinates(photo.coordinates)}</span>
            )}
            {!photo.locationLabel && !photo.coordinates && 'Not known'}
            {photo.coordinates && (
              <LocationPicker
                key={formatCoordinates(photo.coordinates)}
                value={photo.coordinates}
                className="mt-3 h-44 rounded-lg"
              />
            )}
          </Fact>
          {photo.memories.length > 0 && (
            <Fact label="Memories">
              {photo.memories.map((memory) => (
                <Link
                  key={memory.id}
                  to={`/memories/${memory.id}`}
                  className="mr-3 font-medium text-sage-deep underline"
                >
                  {memory.title}
                </Link>
              ))}
            </Fact>
          )}
          {camera && <Fact label="Camera">{camera}</Fact>}
          <Fact label="Original file">
            {photo.originalFilename}
            <span className="block text-soft">
              {photo.width} × {photo.height} pixels, {formatBytes(photo.originalSize)}
            </span>
          </Fact>
          <Fact label="Uploaded">{formatInstant(photo.uploadedAt)}</Fact>
        </dl>
        <DetailsForm photo={photo} />
      </div>

      {open === 'metadata' && <MetadataEditor photo={photo} onClose={() => setOpen(null)} />}
      {open === 'delete' && (
        <ConfirmDialog
          title="Delete this photograph?"
          confirmLabel="Delete photograph"
          busy={remove.isPending}
          onClose={() => setOpen(null)}
          onConfirm={() =>
            remove.mutate(photo.id, {
              onSuccess: () => {
                notify('Photograph deleted');
                onClose();
              },
              onError: (error) => notify(errorMessage(error), 'error'),
            })
          }
        >
          {photoName(photo)} will be removed from your collection
          {photo.memories.length > 0 && ' and from every memory that includes it'}. This cannot be
          undone.
        </ConfirmDialog>
      )}
    </div>
  );
}

function Fact({
  label,
  source,
  children,
}: {
  label: string;
  source?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-sm text-soft">
        {label}
        {source && <span className="ml-2 rounded bg-wash px-1.5 py-0.5">{source}</span>}
      </dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

const detailsFormSchema = z.object({
  title: z.string().trim().max(120, 'Use at most 120 characters'),
  notes: z.string().trim().max(2000, 'Use at most 2000 characters'),
});
type DetailsValues = z.infer<typeof detailsFormSchema>;

function DetailsForm({ photo }: { photo: PhotoDto }) {
  const notify = useToast();
  const save = useUpdateDetails(photo.id);
  const { register, handleSubmit, reset, formState } = useForm<DetailsValues>({
    resolver: zodResolver(detailsFormSchema),
    defaultValues: { title: photo.title, notes: photo.notes },
  });
  const { errors, isDirty } = formState;
  const onSubmit = handleSubmit((values) =>
    save.mutate(values, {
      onSuccess: () => {
        reset(values);
        notify('Title and notes saved');
      },
      onError: (error) => notify(errorMessage(error), 'error'),
    }),
  );
  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className="space-y-4 border-t border-line pt-6"
    >
      <Field label="Title" error={errors.title?.message}>
        {(control) => <input {...control} {...register('title')} />}
      </Field>
      <Field label="Notes" error={errors.notes?.message}>
        {(control) => <textarea rows={3} {...control} {...register('notes')} />}
      </Field>
      <Button type="submit" disabled={!isDirty} busy={save.isPending}>
        Save title and notes
      </Button>
    </form>
  );
}
