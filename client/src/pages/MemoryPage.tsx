import type { MemoryDto } from '@memorymap/shared';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, buttonClass } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Dialog } from '../components/common/Dialog';
import { Field } from '../components/common/Field';
import { Pager } from '../components/common/Pager';
import {
  EmptyState,
  ErrorState,
  GridSkeleton,
  Loading,
  PageHeader,
} from '../components/common/States';
import { useToast } from '../components/common/toast';
import { PhotoGrid } from '../components/gallery/PhotoGrid';
import { useDeleteMemory, useMemory, useUpdateMemory } from '../features/memories/useMemories';
import { PhotoPicker } from '../features/photos/PhotoPicker';
import { usePhotos } from '../features/photos/usePhotos';
import { usePhotoLink } from '../hooks/usePhotoLink';
import { errorMessage } from '../services/api';
import { formatRange, plural } from '../utils/format';

export default function MemoryPage() {
  const { id = '' } = useParams();
  const { data: memory, error, refetch } = useMemory(id);
  if (error) {
    return (
      <>
        <ErrorState error={error} onRetry={() => void refetch()} />
        <Link to="/memories" className={`${buttonClass('quiet')} mt-4`}>
          Back to memories
        </Link>
      </>
    );
  }
  return memory ? (
    <MemoryView key={memory.id} memory={memory} />
  ) : (
    <Loading label="Loading memory" />
  );
}

function MemoryView({ memory }: { memory: MemoryDto }) {
  const notify = useToast();
  const navigate = useNavigate();
  const { openPhoto } = usePhotoLink();
  const update = useUpdateMemory(memory.id);
  const remove = useDeleteMemory();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<'edit' | 'add' | 'delete' | null>(null);
  /** Null when the grid opens photographs, a set while it selects them. */
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const photos = usePhotos({ memoryId: memory.id, sort: 'captured-asc', page, limit: 48 });

  const change = (input: Parameters<typeof update.mutate>[0], message: string) =>
    update.mutate(input, {
      onSuccess: () => {
        notify(message);
        setOpen(null);
        setSelected(null);
        setPage(1);
      },
      onError: (error) => notify(errorMessage(error), 'error'),
    });

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  };

  return (
    <>
      <Link to="/memories" className="mb-4 inline-block font-medium text-sage-deep underline">
        All memories
      </Link>
      <PageHeader
        title={memory.title}
        actions={
          <>
            <Button onClick={() => setOpen('add')}>Add photographs</Button>
            <Button variant="secondary" onClick={() => setOpen('edit')}>
              Edit details
            </Button>
            <Link to={`/map?memory=${memory.id}`} className={buttonClass('secondary')}>
              Show on map
            </Link>
            <Button variant="dangerOutline" onClick={() => setOpen('delete')}>
              Delete
            </Button>
          </>
        }
      >
        {formatRange(memory.startDate, memory.endDate)}, {plural(memory.photoCount, 'photograph')}
      </PageHeader>
      {memory.description && (
        <p className="-mt-3 mb-8 max-w-2xl text-lg whitespace-pre-line">{memory.description}</p>
      )}

      {memory.photoCount > 0 && (
        <div className="mb-5 flex min-h-11 flex-wrap items-center gap-2">
          {selected ? (
            <>
              <span aria-live="polite" className="mr-2 text-soft">
                {plural(selected.size, 'photograph')} selected
              </span>
              <Button
                variant="secondary"
                disabled={selected.size === 0}
                busy={update.isPending}
                onClick={() =>
                  change({ removePhotoIds: [...selected] }, 'Removed from this memory')
                }
              >
                Remove from memory
              </Button>
              <Button
                variant="secondary"
                disabled={selected.size !== 1}
                onClick={() => change({ coverPhotoId: [...selected][0] }, 'Cover changed')}
              >
                Use as cover
              </Button>
              <Button variant="quiet" onClick={() => setSelected(null)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button variant="quiet" className="-ml-4" onClick={() => setSelected(new Set())}>
              Select photographs
            </Button>
          )}
        </div>
      )}

      {photos.error ? (
        <ErrorState error={photos.error} onRetry={() => void photos.refetch()} />
      ) : !photos.data ? (
        <GridSkeleton />
      ) : photos.data.photos.length === 0 ? (
        <EmptyState
          title="This memory has no photographs"
          action={<Button onClick={() => setOpen('add')}>Add photographs</Button>}
        >
          The photographs it held were deleted or removed.
        </EmptyState>
      ) : (
        <>
          <PhotoGrid
            photos={photos.data.photos}
            selected={selected ?? undefined}
            onOpen={selected ? toggle : openPhoto}
          />
          <Pager pagination={photos.data.pagination} onPage={setPage} />
        </>
      )}

      {open === 'add' && (
        <PhotoPicker
          title={`Add photographs to ${memory.title}`}
          confirmLabel="Add photographs"
          busy={update.isPending}
          onClose={() => setOpen(null)}
          onConfirm={(addPhotoIds) => change({ addPhotoIds }, 'Photographs added')}
        />
      )}
      {open === 'edit' && (
        <EditDialog
          memory={memory}
          busy={update.isPending}
          onClose={() => setOpen(null)}
          onSave={(input) => change(input, 'Memory saved')}
        />
      )}
      {open === 'delete' && (
        <ConfirmDialog
          title="Delete this memory?"
          confirmLabel="Delete memory"
          busy={remove.isPending}
          onClose={() => setOpen(null)}
          onConfirm={() =>
            remove.mutate(memory.id, {
              onSuccess: () => {
                notify('Memory deleted. Its photographs were kept.');
                void navigate('/memories', { replace: true });
              },
              onError: (error) => notify(errorMessage(error), 'error'),
            })
          }
        >
          {memory.title} will be removed. Its photographs stay in your collection.
        </ConfirmDialog>
      )}
    </>
  );
}

interface EditDialogProps {
  memory: MemoryDto;
  busy: boolean;
  onSave: (input: { title: string; description: string }) => void;
  onClose: () => void;
}

function EditDialog({ memory, busy, onSave, onClose }: EditDialogProps) {
  const [title, setTitle] = useState(memory.title);
  const [description, setDescription] = useState(memory.description);
  return (
    <Dialog title="Edit memory" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave({ title: title.trim(), description: description.trim() });
        }}
        className="space-y-5"
      >
        <Field label="Title">
          {(control) => (
            <input
              {...control}
              value={title}
              required
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
            />
          )}
        </Field>
        <Field label="Description">
          {(control) => (
            <textarea
              {...control}
              rows={4}
              value={description}
              maxLength={2000}
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy} disabled={!title.trim()}>
            Save memory
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
