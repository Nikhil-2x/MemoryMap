import { useId, type ReactElement } from 'react';

export const inputClass =
  'block min-h-11 w-full rounded-md border border-muted/60 bg-surface px-3 py-2 text-base text-ink placeholder:text-muted focus:border-sage aria-invalid:border-brick';

interface FieldProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  /** Receives the attributes that tie the control to its label and messages. */
  children: (control: {
    id: string;
    className: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => ReactElement;
}

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[0.95rem] font-medium">
        {label}
      </label>
      {children({
        id,
        className: inputClass,
        'aria-invalid': Boolean(error),
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p
          id={`${id}-message`}
          role={error ? 'alert' : undefined}
          className={`mt-1.5 text-sm ${error ? 'text-brick' : 'text-soft'}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
