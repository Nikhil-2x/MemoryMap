import type { StyleSpecification } from 'maplibre-gl';

const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const STYLE_TIMEOUT_MS = 8000;

export const MAP_STYLE_URL =
  (import.meta.env.VITE_MAP_STYLE_URL as string | undefined) || DEFAULT_STYLE_URL;

/** A plain background. Photographs can still be placed when the provider is down. */
export const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e6e9e0' } }],
};

/**
 * Fetches the style before the map is created, so a provider failure becomes a
 * plain background and not a map that never finishes loading.
 */
export async function loadMapStyle(): Promise<{ style: StyleSpecification; failed: boolean }> {
  try {
    const response = await fetch(MAP_STYLE_URL, { signal: AbortSignal.timeout(STYLE_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Map style returned ${response.status}`);
    return { style: (await response.json()) as StyleSpecification, failed: false };
  } catch {
    return { style: FALLBACK_STYLE, failed: true };
  }
}

export function supportsWebGL(): boolean {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}
