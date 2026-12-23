import type { ButtonHTMLAttributes } from 'react';

const VARIANTS = {
  primary: 'bg-sage text-white hover:bg-sage-deep',
  secondary: 'bg-surface text-ink ring-1 ring-line ring-inset hover:bg-wash',
  dangerOutline: 'bg-surface text-brick ring-1 ring-line ring-inset hover:bg-brick-wash',
  quiet: 'text-sage-deep hover:bg-sage-wash',
  danger: 'bg-brick text-white hover:opacity-90',
};

export const buttonClass = (variant: keyof typeof VARIANTS = 'primary', className = '') =>
  `inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-[0.95rem] font-medium transition-colors disabled:opacity-50 ${VARIANTS[variant]} ${className}`;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  /** Disables the button and announces that work is under way. */
  busy?: boolean;
}

export function Button({ variant, busy = false, className, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={buttonClass(variant, className)}
    />
  );
}
