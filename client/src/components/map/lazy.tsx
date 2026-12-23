import { lazy, Suspense, type ComponentProps } from 'react';
import { Loading } from '../common/States';

// MapLibre is by far the largest dependency, so it loads only where a map is shown.
const PhotoMapInner = lazy(() => import('./PhotoMap').then((m) => ({ default: m.PhotoMap })));
const LocationPickerInner = lazy(() =>
  import('./LocationPicker').then((m) => ({ default: m.LocationPicker })),
);

export const PhotoMap = (props: ComponentProps<typeof PhotoMapInner>) => (
  <Suspense fallback={<Loading label="Loading map" />}>
    <PhotoMapInner {...props} />
  </Suspense>
);

export const LocationPicker = (props: ComponentProps<typeof LocationPickerInner>) => (
  <Suspense fallback={<Loading label="Loading map" />}>
    <LocationPickerInner {...props} />
  </Suspense>
);
