import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { Pager } from '../components/common/Pager';
import { EmptyState, ErrorState, Loading, PageHeader } from '../components/common/States';
import { useToast } from '../components/common/toast';
import { MemoryCard } from '../features/memories/MemoryCard';
import { MergeDialog } from '../features/memories/MergeDialog';
import { Suggestions } from '../features/memories/Suggestions';
import { useCreateMemory, useMemories } from '../features/memories/useMemories';
import { PhotoPicker } from '../features/photos/PhotoPicker';
import { errorMessage } from '../services/api';

export default function MemoriesPage() {
  const navigate = useNavigate();
  const notify = useToast();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<'create' | 'merge' | null>(null);
  const { data, error, refetch } = useMemories({ page });
  const create = useCreateMemory();
  const total = data?.pagination.total ?? 0;

  return (
    <>
      <PageHeader
        title="Memories"
        actions={
          <>
            {total >= 2 && (
              <Button variant="secondary" onClick={() => setOpen('merge')}>
                Merge
              </Button>
            )}
            <Button onClick={() => setOpen('create')}>New memory</Button>
          </>
        }
      >
        Trips, days and events, each holding the photographs that belong together.
      </PageHeader>

      <div className="space-y-16">
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : !data ? (
          <Loading label="Loading memories" />
        ) : data.memories.length === 0 ? (
          <EmptyState title="No saved memories yet">
            Save a suggestion below, or choose photographs yourself.
          </EmptyState>
        ) : (
          <section aria-labelledby="saved-title">
            <h2 id="saved-title" className="sr-only">
              Saved memories
            </h2>
            <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {data.memories.map((memory) => (
                <li key={memory.id}>
                  <MemoryCard memory={memory} />
                </li>
              ))}
            </ul>
            <Pager pagination={data.pagination} onPage={setPage} />
          </section>
        )}
        <Suggestions />
      </div>

      {open === 'merge' && <MergeDialog onClose={() => setOpen(null)} />}
      {open === 'create' && (
        <PhotoPicker
          title="Choose photographs for the new memory"
          confirmLabel="Create memory"
          busy={create.isPending}
          onClose={() => setOpen(null)}
          onConfirm={(photoIds) =>
            create.mutate(
              { title: 'Untitled memory', photoIds, creationSource: 'manual' },
              {
                onSuccess: (memory) => {
                  notify('Memory created. Give it a title.');
                  void navigate(`/memories/${memory.id}`);
                },
                onError: (cause) => notify(errorMessage(cause), 'error'),
              },
            )
          }
        />
      )}
    </>
  );
}
