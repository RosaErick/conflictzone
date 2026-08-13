/**
 * Persist the map's display mode and last viewport across visits (localStorage).
 *
 * Source-of-truth precedence for the viewport: **URL > localStorage > default**.
 * The deep-link layer (cat 1) already owns the *filters* in the URL; if a future
 * task puts the viewport in the URL too, the URL value must win over the stored
 * one (see docs/map.md). Today only filters live in the URL, so localStorage is
 * the effective source for mode + viewport, falling back to the Rio default when
 * absent or invalid.
 *
 * Pure-ish: reads/writes localStorage but never touches React or the map. All
 * access is guarded so SSR / privacy-mode (no localStorage) degrades to default.
 */
import type { MapMode } from '$lib/map/map';

const STORAGE_KEY = 'cz.map.prefs.v1';

export interface MapPrefs {
  mode: MapMode;
  center: [number, number];
  zoom: number;
}

function isValidMode(value: unknown): value is MapMode {
  return value === 'pontos' || value === 'heatmap';
}

function isLngLat(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1]) &&
    // Rough world sanity bounds.
    value[0] >= -180 &&
    value[0] <= 180 &&
    value[1] >= -90 &&
    value[1] <= 90
  );
}

/** Read stored prefs, or null when absent/invalid/unavailable. */
export function readMapPrefs(): MapPrefs | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MapPrefs>;
    if (
      !isValidMode(parsed.mode) ||
      !isLngLat(parsed.center) ||
      typeof parsed.zoom !== 'number' ||
      !Number.isFinite(parsed.zoom)
    ) {
      return null;
    }
    return { mode: parsed.mode, center: parsed.center, zoom: parsed.zoom };
  } catch {
    return null;
  }
}

/** Persist prefs; silently no-ops when localStorage is unavailable. */
export function writeMapPrefs(prefs: MapPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* localStorage unavailable (privacy mode / quota) — skip persistence */
  }
}
