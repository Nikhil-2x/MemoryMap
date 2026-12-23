import { GROUPING_DEFAULTS, type SuggestionDto } from '@memorymap/shared';
import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Field, inputClass } from '../../components/common/Field';
import { Photo } from '../../components/common/Photo';
import { ErrorState, Loading } from '../../components/common/States';
import { useToast } from '../../components/common/toast';
import { usePhotoLink } from '../../hooks/usePhotoLink';
import { errorMessage } from '../../services/api';
import { plural } from '../../utils/format';
import { useCreateMemory, useSuggestions } from './useMemories';

const GAPS = [12, 24, 48, 96];
const DISTANCES = [10, 25, 50, 150];

export function Suggestions() {
  const [maxGapHours, setGap] = useState<number>(GROUPING_DEFAULTS.maxGapHours);
  const [maxDistanceKm, setDistance] = useState<number>(GROUPING_DEFAULTS.maxDistanceKm);
  const { data, error, refetch } = useSuggestions({ maxGapHours, maxDistanceKm });

  return (
    <section aria-labelledby="suggestions-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="suggestions-title" className="text-2xl font-semibold">
            Suggested memories
          </h2>
          <p className="mt-1 max-w-xl text-soft">
            Photographs taken close together in time and place. Nothing is saved until you choose
            to.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">
            Longest gap
            <select
              value={maxGapHours}
              onChange={(event) => setGap(Number(event.target.value))}
              className={`${inputClass} mt-1`}
            >
              {GAPS.map((hours) => (
                <option key={hours} value={hours}>
                  {hours} hours
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Furthest apart
            <select
              value={maxDistanceKm}
              onChange={(event) => setDistance(Number(event.target.value))}
              className={`${inputClass} mt-1`}
            >
              {DISTANCES.map((km) => (
                <option key={km} value={km}>
                  {km} km
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <Loading label="Looking for memories" />
      ) : data.suggestions.length === 0 ? (
        <p className="rounded-lg bg-wash px-5 py-6 text-soft">
          No suggestions right now. They appear when two or more dated photographs, not already in a
          memory, were taken close together.
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.suggestions.map((suggestion) => (
            <SuggestionRow key={suggestion.id} suggestion={suggestion} />
          ))}
        </ul>
      )}
      {data && data.ungroupedCount > 0 && (
        <p className="mt-4 text-sm text-soft">
          {plural(data.ungroupedCount, 'dated photograph')} did not match any other.
        </p>
      )}
    </section>
  );
}

const STRIP = 6;

function SuggestionRow({ suggestion }: { suggestion: SuggestionDto }) {
  const notify = useToast();
  const { openPhoto } = usePhotoLink();
  const create = useCreateMemory();
  const [title, setTitle] = useState(suggestion.suggestedTitle);
  const hidden = suggestion.photoIds.length - STRIP;

  return (
    <li className="grid gap-5 py-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="grid grid-cols-6 gap-1.5 self-start">
        {suggestion.photoIds.slice(0, STRIP).map((id, index) => (
          <button
            key={id}
            type="button"
            onClick={() => openPhoto(id)}
            aria-label={`Open photograph ${index + 1} of ${suggestion.photoIds.length}`}
            className="relative"
          >
            <Photo id={id} alt="" className="aspect-square w-full rounded-print object-cover" />
            {hidden > 0 && index === STRIP - 1 && (
              <span className="absolute inset-0 grid place-items-center rounded-print bg-ink/70 font-semibold text-white">
                +{hidden}
              </span>
            )}
          </button>
        ))}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate(
            { title, photoIds: suggestion.photoIds, creationSource: 'suggestion' },
            {
              onSuccess: () => notify('Memory saved'),
              onError: (error) => notify(errorMessage(error), 'error'),
            },
          );
        }}
      >
        <Field label="Memory title">
          {(control) => (
            <input
              {...control}
              value={title}
              maxLength={120}
              required
              onChange={(event) => setTitle(event.target.value)}
            />
          )}
        </Field>
        <p className="my-3 text-sm text-soft">{suggestion.reason}</p>
        <Button type="submit" busy={create.isPending}>
          Save memory
        </Button>
      </form>
    </li>
  );
}
