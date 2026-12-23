import type { MapPhotoFeature } from '@memorymap/shared';
import { LngLatBounds, Marker, type GeoJSONSource, type Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { imageUrl } from '../../services/api';
import { plural } from '../../utils/format';
import { Button } from '../common/Button';
import { MapFrame } from './MapFrame';
import { useMapLibre } from './useMapLibre';

const SOURCE = 'photos';
const MAX_ZOOM = 18;
const MAX_GROUP = 500;

interface PhotoMapProps {
  features: MapPhotoFeature[];
  selectedId?: string | null;
  onSelectPhoto: (id: string) => void;
  /** Called with the photographs behind a cluster. */
  onSelectGroup: (ids: string[]) => void;
  className?: string;
}

interface MarkerInfo {
  key: string;
  coordinates: [number, number];
  coverId: string;
  clusterId?: number;
  count?: number;
  label: string;
}

function readMarkers(map: MapLibreMap): MarkerInfo[] {
  // Tiles overlap at their edges, so the same feature can be returned twice.
  const found = new Map<string, MarkerInfo>();
  for (const feature of map.querySourceFeatures(SOURCE)) {
    if (feature.geometry.type !== 'Point') continue;
    const coordinates = feature.geometry.coordinates as [number, number];
    const properties = feature.properties as {
      id: string;
      title: string;
      cluster?: boolean;
      cluster_id: number;
      point_count: number;
      cover: string;
    };
    const info: MarkerInfo = properties.cluster
      ? {
          key: `cluster-${properties.cluster_id}-${properties.point_count}`,
          coordinates,
          coverId: properties.cover,
          clusterId: properties.cluster_id,
          count: properties.point_count,
          label: `Show ${plural(properties.point_count, 'photograph')} here`,
        }
      : {
          key: properties.id,
          coordinates,
          coverId: properties.id,
          label: `Show ${properties.title}`,
        };
    found.set(info.key, info);
  }
  return [...found.values()];
}

function printElement(photoId: string, tag: 'button' | 'div'): HTMLElement {
  const element = document.createElement(tag);
  element.className = 'map-print';
  const image = document.createElement('img');
  image.src = imageUrl(photoId, 'thumbnail');
  image.alt = '';
  image.decoding = 'async';
  element.append(image);
  return element;
}

export function PhotoMap(props: PhotoMapProps) {
  const { features, selectedId, className } = props;
  const container = useRef<HTMLDivElement>(null);
  const { state, backgroundFailed } = useMapLibre(container, { center: [15, 20], zoom: 1.2 });
  const map = state.status === 'ready' ? state.map : null;

  const fitAll = useCallback(
    (target: MapLibreMap, animate: boolean) => {
      if (features.length === 0) return;
      const bounds = new LngLatBounds();
      for (const feature of features) bounds.extend(feature.geometry.coordinates);
      target.fitBounds(bounds, { padding: 72, maxZoom: 13, animate });
    },
    [features],
  );

  const onMarkerClick = useEffectEvent((info: MarkerInfo) => {
    if (!map) return;
    if (info.clusterId === undefined) {
      props.onSelectPhoto(info.coverId);
      return;
    }
    const source = map.getSource<GeoJSONSource>(SOURCE);
    if (!source) return;
    const open = async (clusterId: number) => {
      const [leaves, zoom] = await Promise.all([
        source.getClusterLeaves(clusterId, MAX_GROUP, 0),
        source.getClusterExpansionZoom(clusterId),
      ]);
      props.onSelectGroup(leaves.map((leaf) => (leaf.properties as { id: string }).id));
      // Photographs taken at one exact spot never separate, however far one zooms.
      if (zoom <= MAX_ZOOM) map.easeTo({ center: info.coordinates, zoom: zoom + 0.3 });
    };
    // The cluster may have changed while the click was handled; the next render replaces it.
    open(info.clusterId).catch(() => undefined);
  });

  // Clustering runs in MapLibre's worker. Markers are HTML so that they show the
  // photograph and can be reached with the keyboard.
  useEffect(() => {
    if (!map) return;
    map.addSource(SOURCE, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features },
      cluster: true,
      clusterRadius: 56,
      // Above the map's own limit, so photographs at one spot always stay grouped.
      maxzoom: MAX_ZOOM + 2,
      clusterMaxZoom: MAX_ZOOM + 1,
      clusterProperties: {
        cover: [
          ['coalesce', ['accumulated'], ['get', 'cover']],
          ['get', 'id'],
        ],
      },
    });
    // A source is only loaded when a layer uses it.
    map.addLayer({ id: SOURCE, type: 'circle', source: SOURCE, paint: { 'circle-opacity': 0 } });

    const shown = new Map<string, Marker>();
    const sync = () => {
      if (!map.isSourceLoaded(SOURCE)) return;
      const wanted = new Map(readMarkers(map).map((info) => [info.key, info]));
      for (const [key, marker] of shown) {
        if (!wanted.has(key)) {
          marker.remove();
          shown.delete(key);
        }
      }
      for (const [key, info] of wanted) {
        if (shown.has(key)) continue;
        const element = printElement(info.coverId, 'button');
        element.addEventListener('click', (event) => {
          event.stopPropagation();
          onMarkerClick(info);
        });
        if (info.count) {
          element.dataset.count = String(info.count);
          const badge = document.createElement('span');
          badge.textContent = String(info.count);
          element.append(badge);
        }
        shown.set(key, new Marker({ element }).setLngLat(info.coordinates).addTo(map));
        // Set afterwards, because Marker applies its own generic label.
        element.setAttribute('aria-label', info.label);
      }
    };
    map.on('render', sync);
    fitAll(map, false);

    return () => {
      map.off('render', sync);
      for (const marker of shown.values()) marker.remove();
      // The map may already have been removed along with its style.
      if (map.style) {
        if (map.getLayer(SOURCE)) map.removeLayer(SOURCE);
        if (map.getSource(SOURCE)) map.removeSource(SOURCE);
      }
    };
  }, [map, features, fitAll]);

  // The selected photograph is always visible, even while others cluster over it.
  useEffect(() => {
    const feature = features.find((item) => item.properties.id === selectedId);
    if (!map || !feature) return;
    const element = printElement(feature.properties.id, 'div');
    element.classList.add('map-print--selected');
    const marker = new Marker({ element }).setLngLat(feature.geometry.coordinates).addTo(map);
    element.setAttribute('aria-label', `Selected: ${feature.properties.title}`);
    element.style.zIndex = '2';
    map.easeTo({ center: feature.geometry.coordinates, zoom: Math.max(map.getZoom(), 9) });
    return () => {
      marker.remove();
    };
  }, [map, features, selectedId]);

  return (
    <div className={`relative ${className ?? ''}`}>
      <MapFrame
        container={container}
        state={state}
        backgroundFailed={backgroundFailed}
        label="Map of your photographs"
        className="size-full"
      />
      {map && features.length > 0 && (
        <Button
          variant="secondary"
          className="absolute bottom-10 left-3 shadow-print"
          onClick={() => fitAll(map, true)}
        >
          Show all
        </Button>
      )}
    </div>
  );
}
