import type { RefObject } from 'react';
import type { MapState } from './useMapLibre';

interface MapFrameProps {
  container: RefObject<HTMLDivElement | null>;
  state: MapState;
  backgroundFailed: boolean;
  label: string;
  className?: string;
}

/** The map surface plus its loading and failure messages. */
export function MapFrame({
  container,
  state,
  backgroundFailed,
  label,
  className = '',
}: MapFrameProps) {
  return (
    <div
      role="region"
      aria-label={label}
      className={`relative overflow-hidden bg-wash ${className}`}
    >
      {/* Sized, not positioned: MapLibre's stylesheet sets position: relative on this element. */}
      <div ref={container} className="size-full" />
      {state.status === 'loading' && (
        <p role="status" className="absolute inset-0 grid place-items-center text-soft">
          Loading map…
        </p>
      )}
      {state.status === 'unsupported' && (
        <p
          role="alert"
          className="absolute inset-0 grid place-items-center p-6 text-center text-soft"
        >
          This browser cannot draw the map because WebGL is unavailable. Your photographs are still
          in the gallery and timeline.
        </p>
      )}
      {state.status === 'ready' && backgroundFailed && (
        <p
          role="status"
          className="absolute top-3 left-3 max-w-[calc(100%-5rem)] rounded-md bg-amber-wash px-3 py-2 text-sm text-amber"
        >
          Some of the background map did not load. Your photographs are still shown in the right
          places.
        </p>
      )}
    </div>
  );
}
