/**
 * Pure map helpers — no framework, no fetch, no MapLibre import.
 *
 * Keeping the mode type and the cell bounds here (rather than inside the map
 * component) is what lets callers reference them without statically pulling
 * MapLibre into the entry chunk.
 */

// Backend clamps `cell` to this range (degrees); keep our choices inside it.
export const CELL_MIN = 0.001;
export const CELL_MAX = 0.05;

/**
 * Map display mode.
 *
 * `coropletico` is a first-class third mode (docs/decisions.md ADR-009), not a
 * variant of the other two. It has to live in this union rather than only in
 * the component's local type, because `mapPrefs` validates the persisted mode
 * against it: a value the validator doesn't recognise makes `readMapPrefs()`
 * return `null`, which silently discards the stored **viewport** too.
 */
export type MapMode = 'pontos' | 'heatmap' | 'coropletico' | 'comparar';

export const MAP_MODES = ['pontos', 'heatmap', 'coropletico', 'comparar'] as const;

export function isValidMode(value: unknown): value is MapMode {
	return typeof value === 'string' && (MAP_MODES as readonly string[]).includes(value);
}

/**
 * Fallback density cell (degrees, ~1 km in Rio).
 *
 * Superseded for live requests by `cellForZoom` in `lib/query/density.ts` — the
 * cell is a request parameter and follows the zoom. This stays as the default
 * for callers with no zoom to offer.
 *
 * ⚠️ If you're reading the React app's roadmap: it marks an adaptive
 * `cellForZoom` as delivered, but no such function ever existed in that
 * codebase — it always sent this fixed value. See docs/roadmap.md.
 */
export const DENSITY_CELL = 0.01;

// The old CHOROPLETH_ENABLED flag is gone. It guarded a feature the React
// roadmap called backend-blocked; it never was (ADR-009) — the boundaries are
// public open data and the real blocker is licence verification, which is a
// decision, not a flag.
