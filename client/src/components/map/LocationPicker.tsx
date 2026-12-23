import type { Coordinates } from '@memorymap/shared';
import { Marker } from 'maplibre-gl';
import { useEffect, useEffectEvent, useRef } from 'react';
import { MapFrame } from './MapFrame';
import { useMapLibre } from './useMapLibre';

interface LocationPickerProps {
  value: Coordinates | null;
  /** Leave out for a read-only map. */
  onPick?: (value: Coordinates) => void;
  className?: string;
}

const round = (value: number) => Number(value.toFixed(6));

/** Shows one position. Click the map or drag the pin to change it. */
export function LocationPicker({ value, onPick, className }: LocationPickerProps) {
  const container = useRef<HTMLDivElement>(null);
  const { state, backgroundFailed } = useMapLibre(container, {
    center: value ? [value.longitude, value.latitude] : [15, 20],
    zoom: value ? 10 : 1,
  });
  const map = state.status === 'ready' ? state.map : null;
  const editable = onPick !== undefined;

  const pick = useEffectEvent(({ lng, lat }: { lng: number; lat: number }) => {
    // Panning past the antimeridian yields longitudes beyond 180.
    const longitude = ((((lng + 180) % 360) + 360) % 360) - 180;
    onPick?.({ latitude: round(lat), longitude: round(longitude) });
  });

  useEffect(() => {
    if (!map || !editable) return;
    const onClick = map.on('click', (event) => pick(event.lngLat));
    map.getCanvas().style.cursor = 'crosshair';
    return () => onClick.unsubscribe();
  }, [map, editable]);

  const latitude = value?.latitude;
  const longitude = value?.longitude;
  useEffect(() => {
    if (!map || latitude === undefined || longitude === undefined) return;
    const marker = new Marker({ color: '#356859', draggable: editable })
      .setLngLat([longitude, latitude])
      .addTo(map);
    marker.on('dragend', () => pick(marker.getLngLat()));
    if (!map.getBounds().contains([longitude, latitude]))
      map.easeTo({ center: [longitude, latitude] });
    return () => {
      marker.remove();
    };
  }, [map, latitude, longitude, editable]);

  return (
    <MapFrame
      container={container}
      state={state}
      backgroundFailed={backgroundFailed}
      label={editable ? 'Choose a location' : 'Photograph location'}
      className={className ?? 'h-72 rounded-lg'}
    />
  );
}
