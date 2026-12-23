import type { PhotoDto } from '@memorymap/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '../../components/common/Button';
import { Dialog } from '../../components/common/Dialog';
import { Field } from '../../components/common/Field';
import { Photo } from '../../components/common/Photo';
import { useToast } from '../../components/common/toast';
import { LocationPicker } from '../../components/map/lazy';
import { errorMessage } from '../../services/api';
import { photoName, SOURCE_LABELS } from '../../utils/format';
import {
  metadataFormSchema,
  toMetadataForm,
  toMetadataPatch,
  type MetadataForm,
} from './metadataForm';
import { useUpdateMetadata } from './usePhotos';

export function MetadataEditor({ photo, onClose }: { photo: PhotoDto; onClose: () => void }) {
  const notify = useToast();
  const save = useUpdateMetadata(photo.id);
  const { register, handleSubmit, setValue, control, formState } = useForm<MetadataForm>({
    resolver: zodResolver(metadataFormSchema),
    defaultValues: toMetadataForm(photo),
  });
  const { errors } = formState;
  const [latitude, longitude] = useWatch({ control, name: ['latitude', 'longitude'] });
  const isPlaced =
    latitude !== '' &&
    longitude !== '' &&
    Math.abs(Number(latitude)) <= 90 &&
    Math.abs(Number(longitude)) <= 180;

  const fill = (values: Partial<MetadataForm>) => {
    for (const [key, value] of Object.entries(values)) {
      setValue(key as keyof MetadataForm, value, { shouldValidate: formState.isSubmitted });
    }
  };

  const onSubmit = handleSubmit((form) => {
    const patch = toMetadataPatch(photo, form);
    if (!patch) {
      onClose();
      return;
    }
    save.mutate(patch, {
      onSuccess: () => {
        notify('Details saved. Memory suggestions have been updated.');
        onClose();
      },
      onError: (error) => notify(errorMessage(error), 'error'),
    });
  });

  return (
    <Dialog title="Edit date and location" onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-7">
        <div className="flex items-center gap-4">
          <Photo id={photo.id} alt="" className="size-20 rounded-print object-cover" />
          <p className="min-w-0 truncate font-medium">{photoName(photo)}</p>
        </div>

        <fieldset>
          <legend className="text-lg font-semibold">When it was taken</legend>
          <p className="mb-4 text-sm text-soft">
            Current source: {SOURCE_LABELS[photo.dateSource]}. Use the local time at the place.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Date" error={errors.date?.message}>
              {(control) => <input type="date" {...control} {...register('date')} />}
            </Field>
            <Field label="Time (optional)" error={errors.time?.message}>
              {(control) => <input type="time" step={1} {...control} {...register('time')} />}
            </Field>
            <Field label="UTC offset (optional)" error={errors.offset?.message}>
              {(control) => <input placeholder="+05:30" {...control} {...register('offset')} />}
            </Field>
          </div>
          <Button
            variant="quiet"
            className="mt-2 -ml-4"
            onClick={() => fill({ date: '', time: '', offset: '' })}
          >
            Clear date
          </Button>
        </fieldset>

        <fieldset>
          <legend className="text-lg font-semibold">Where it was taken</legend>
          <p className="mb-4 text-sm text-soft">
            Current source: {SOURCE_LABELS[photo.locationSource]}. Click the map to place the
            photograph, or type its coordinates.
          </p>
          <LocationPicker
            value={isPlaced ? { latitude: Number(latitude), longitude: Number(longitude) } : null}
            onPick={(value) =>
              fill({ latitude: String(value.latitude), longitude: String(value.longitude) })
            }
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Latitude" error={errors.latitude?.message}>
              {(control) => <input inputMode="decimal" {...control} {...register('latitude')} />}
            </Field>
            <Field label="Longitude" error={errors.longitude?.message}>
              {(control) => <input inputMode="decimal" {...control} {...register('longitude')} />}
            </Field>
            <div className="sm:col-span-2">
              <Field
                label="Place name"
                hint="Your own name for this place, such as Goa"
                error={errors.label?.message}
              >
                {(control) => <input {...control} {...register('label')} />}
              </Field>
            </div>
          </div>
          <Button
            variant="quiet"
            className="mt-2 -ml-4"
            onClick={() => fill({ latitude: '', longitude: '', label: '' })}
          >
            Clear location
          </Button>
        </fieldset>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={save.isPending}>
            Save details
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
