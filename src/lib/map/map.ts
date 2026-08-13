/**
 * Pure map helpers (no React, no fetch).
 */

// Backend clamps `cell` to this range (degrees); keep our choices inside it.
export const CELL_MIN = 0.001;
export const CELL_MAX = 0.05;

// Map display mode. Lives here (pure module) rather than in IncidentMap.tsx so
// that callers needing only the type/constants (Index, mapPrefs) don't have to
// statically import the heavy MapLibre component — which would drag MapLibre
// into the initial chunk and defeat the T5.1 code splitting.
export type MapMode = "pontos" | "heatmap";

// Célula fixa do grid de densidade (graus, ~1 km no RJ). O heatmap mostra a
// densidade da cidade inteira (não por viewport), então um valor único basta.
export const DENSITY_CELL = 0.01;

// ⛔ T2.4 BACKEND — choropleth by neighborhood needs RJ polygons (GeoJSON) the
// backend does not serve yet. The fill-layer infra stays OFF behind this flag;
// flipping it on without the polygons does nothing. See docs/roadmap.md for the
// backend dependency (expose neighborhoods as GeoJSON or host a static file).
export const CHOROPLETH_ENABLED = false;
