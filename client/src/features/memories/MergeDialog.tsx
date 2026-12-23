import { MAX_MEMORIES_PER_MERGE } from '@memorymap/shared';
import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Dialog } from '../../components/common/Dialog';
import { Field } from '../../components/common/Field';
import { useToast } from '../../components/common/toast';
import { errorMessage } from '../../services/api';
import { formatRange, plural } from '../../utils/format';
import { useMemoryOptions, useMergeMemories } from './useMemories';

export function MergeDialog({ onClose }: { onClose: () => void }) {
  const notify = useToast();
  const { data } = useMemoryOptions();
  const merge = useMergeMemories();
  const [ids, setIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const suggested = data?.memories.find((memory) => memory.id === ids[0])?.title ?? '';

  return (
    <Dialog title="Merge memories" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          merge.mutate(
            { title: title.trim() || suggested, memoryIds: ids },
            {
              onSuccess: () => {
                notify('Memories merged');
                onClose();
              },
              onError: (error) => notify(errorMessage(error), 'error'),
            },
          );
        }}
      >
        <fieldset>
          <legend className="mb-3 text-soft">
            Choose two or more. Their photographs move into one memory, and the others are removed.
          </legend>
          <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-md border border-line bg-surface">
            {data?.memories.map((memory) => (
              <li key={memory.id}>
                <label className="flex min-h-12 items-center gap-3 px-4 py-2">
                  <input
                    type="checkbox"
                    checked={ids.includes(memory.id)}
                    disabled={!ids.includes(memory.id) && ids.length >= MAX_MEMORIES_PER_MERGE}
                    onChange={(event) =>
                      setIds(
                        event.target.checked
                          ? [...ids, memory.id]
                          : ids.filter((id) => id !== memory.id),
                      )
                    }
                    className="size-4 accent-sage"
                  />
                  <span>
                    <span className="block font-medium">{memory.title}</span>
                    <span className="block text-sm text-soft">
                      {formatRange(memory.startDate, memory.endDate)},{' '}
                      {plural(memory.photoCount, 'photograph')}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <div className="mt-5">
          <Field label="Title of the merged memory">
            {(control) => (
              <input
                {...control}
                value={title}
                placeholder={suggested}
                maxLength={120}
                onChange={(event) => setTitle(event.target.value)}
              />
            )}
          </Field>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={ids.length < 2} busy={merge.isPending}>
            Merge {ids.length >= 2 ? plural(ids.length, 'memory', 'memories') : 'memories'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
