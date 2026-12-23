import { useCallback, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type Notify } from './toast';

interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const region = useRef<HTMLDivElement>(null);

  const notify = useCallback<Notify>((message, tone = 'success') => {
    const id = nextId.current++;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    // Reopening the popover lifts it above any dialog that is open.
    const element = region.current;
    if (element && typeof element.showPopover === 'function') {
      if (element.matches(':popover-open')) element.hidePopover();
      element.showPopover();
    }
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 5000);
  }, []);

  return (
    <ToastContext value={notify}>
      {children}
      <div
        ref={region}
        popover="manual"
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-auto bottom-20 m-auto w-fit max-w-[calc(100%-2rem)] space-y-2 overflow-visible bg-transparent md:bottom-6"
      >
        {toasts.map((toast) => (
          <p
            key={toast.id}
            className={`rounded-md px-4 py-3 text-center font-medium text-white shadow-float ${toast.tone === 'error' ? 'bg-brick' : 'bg-ink'}`}
          >
            {toast.message}
          </p>
        ))}
      </div>
    </ToastContext>
  );
}
