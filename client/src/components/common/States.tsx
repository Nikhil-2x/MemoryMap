import type { ReactNode } from 'react';
import { errorMessage } from '../../services/api';
import { Button } from './Button';

export function EmptyState(props: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-muted/50 px-6 py-14 text-center">
      <h2 className="text-xl font-semibold">{props.title}</h2>
      {props.children && <div className="mx-auto mt-2 max-w-md text-soft">{props.children}</div>}
      {props.action && <div className="mt-6 flex justify-center">{props.action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl bg-brick-wash px-6 py-8 text-center text-brick">
      <p className="font-medium">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-40 place-items-center text-soft">
      <span className="animate-pulse">{label}…</span>
    </div>
  );
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading photographs" className="photo-grid">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="aspect-square animate-pulse rounded-print bg-wash" />
      ))}
    </div>
  );
}

export function PageHeader(props: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{props.title}</h1>
        {props.children && <p className="mt-2 max-w-2xl text-soft">{props.children}</p>}
      </div>
      {props.actions && <div className="flex flex-wrap gap-2">{props.actions}</div>}
    </header>
  );
}
