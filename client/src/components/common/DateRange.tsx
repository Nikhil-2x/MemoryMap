import { inputClass } from './Field';

interface DateRangeProps {
  from: string | undefined;
  to: string | undefined;
  onChange: (changes: { from?: string | undefined; to?: string | undefined }) => void;
}

/** Keeps the range in order: moving one end past the other moves both. */
export function DateRange({ from, to, onChange }: DateRangeProps) {
  return (
    <>
      <label className="text-sm">
        From
        <input
          type="date"
          value={from ?? ''}
          onChange={({ target }) =>
            onChange({ from: target.value, ...(to && target.value > to && { to: target.value }) })
          }
          className={`${inputClass} mt-1`}
        />
      </label>
      <label className="text-sm">
        To
        <input
          type="date"
          value={to ?? ''}
          onChange={({ target }) =>
            onChange({
              to: target.value,
              ...(from && target.value && target.value < from && { from: target.value }),
            })
          }
          className={`${inputClass} mt-1`}
        />
      </label>
    </>
  );
}
