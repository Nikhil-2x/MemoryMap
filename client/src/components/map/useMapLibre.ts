import { Map as MapLibreMap, NavigationControl, setWorkerUrl, type LngLatLike } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useState, type RefObject } from 'react';
import { loadMapStyle, supportsWebGL } from './mapStyle';

setWorkerUrl(workerUrl);

export type MapState =
  { status: 'loading' } | { status: 'unsupported' } | { status: 'ready'; map: MapLibreMap };

interface Options {
  center: LngLatLike;
  zoom: number;
}

/** Creates a map in the container and removes it, with its WebGL context, on unmount. */
export function useMapLibre(container: RefObject<HTMLDivElement | null>, initial: Options) {
  const [state, setState] = useState<MapState>({ status: 'loading' });
  const [backgroundFailed, setBackgroundFailed] = useState(false);
  // Only the first position matters. Later changes move the existing map.
  const [start] = useState(initial);

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;

    const create = async () => {
      const { style, failed } = await loadMapStyle();
      if (cancelled || !container.current) return;
      setBackgroundFailed(failed);
      if (!supportsWebGL()) {
        setState({ status: 'unsupported' });
        return;
      }
      try {
        const created = new MapLibreMap({
          container: container.current,
          style,
          ...start,
          maxZoom: 18,
          dragRotate: false,
          attributionControl: { compact: false },
        });
        map = created;
        created.touchZoomRotate.disableRotation();
        created.addControl(new NavigationControl({ showCompass: false }), 'top-right');
        // Not "load", which waits for every tile and so may never come.
        created.once('style.load', () => {
          if (!cancelled) setState({ status: 'ready', map: created });
        });
        created.on('error', () => {
          if (!cancelled) setBackgroundFailed(true);
        });
      } catch {
        setState({ status: 'unsupported' });
      }
    };
    void create();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [container, start]);

  return { state, backgroundFailed };
}
