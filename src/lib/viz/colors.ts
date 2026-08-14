/**
 * Single source of truth for map/chart color. Pure module — no framework
 * imports, safe to unit-test and safe to hand to MapLibre.
 *
 * Two constraints shape this file:
 *
 * 1. **MapLibre's WebGL paint expressions cannot read CSS custom properties.**
 *    So the values live here as absolute hex, and the map picks the light or
 *    dark set explicitly when the theme changes. Everything that *is* plain DOM
 *    (legends, chart chrome) reads the same constants, so a swatch can never
 *    drift from the layer it describes.
 *
 * 2. **Color follows the job, not taste** (see docs/design-system.md):
 *    - magnitude → SEQUENTIAL, one hue, light→dark, monotonic in OKLab L
 *    - identity  → CATEGORICAL, fixed slot order, never cycled
 *    - state     → STATUS, reserved, never reused as a series color
 *
 * The categorical slots are the validated defaults from the `dataviz` skill's
 * reference palette; the sequential ramp and surfaces were validated for this
 * project. Re-run the checks in docs/design-system.md before changing a value.
 */

export type Mode = 'light' | 'dark';

// --- Surfaces -------------------------------------------------------------
// The ground a mark is measured against. The palette checks were run against
// these exact values, so they are not decorative — changing one invalidates the
// contrast results.
export const SURFACE = {
	light: '#fcfcfb',
	dark: '#1a1a19'
} as const;

/**
 * Tinta principal, espelhada de `app.css`.
 *
 * Existe pelo mesmo motivo que `SURFACE`: o WebGL do MapLibre não lê CSS var,
 * então quem pinta um rótulo dentro do mapa precisa do valor absoluto.
 */
export const INK = {
	light: '#16150f',
	dark: '#f7f7f4'
} as const;

// --- Sequential: magnitude ------------------------------------------------
// ONE hue, light→dark, five discrete steps. Discrete (not continuous) on
// purpose: the map legend, the temporal heatmap legend and the cells all read
// off the same five buckets, so the legend is exact rather than approximate.
//
// Verified monotonic in OKLab lightness — light L 0.953→0.494, dark 0.272→0.779.
export const DENSITY_RAMP = {
	light: ['#fdece0', '#f8c4a0', '#ef9264', '#dc5f34', '#a83417'],
	dark: ['#3a1f13', '#6b3520', '#a34f2b', '#d4703f', '#f0a273']
} as const;

/** Cell/bin color for an empty bucket — the surface itself, not a ramp step. */
export const HEATMAP_EMPTY = SURFACE.light;
export const HEATMAP_EMPTY_DARK = SURFACE.dark;

/**
 * Bucket a count into a sequential ramp step.
 *
 * Returns the surface color for an empty cell (`count <= 0`) or an undefined
 * scale (`max <= 0`), otherwise the ramp step for this cell's share of the
 * busiest one. Counts at or above `max` clamp to the darkest step.
 *
 * Pure and cheap — called once per cell of a 7×24 grid.
 */
export function heatmapCellColor(count: number, max: number, mode: Mode = 'light'): string {
	if (count <= 0 || max <= 0) return mode === 'dark' ? HEATMAP_EMPTY_DARK : HEATMAP_EMPTY;
	const ramp = DENSITY_RAMP[mode];
	const share = Math.min(1, count / max);
	// share 0→1 maps onto steps 0→last; ceil so any non-zero count gets a
	// visible step rather than the near-invisible lightest one.
	const step = Math.max(0, Math.ceil(share * ramp.length) - 1);
	return ramp[step];
}

/** Legend rows for the sequential ramp — same values the cells use. */
export function densityLegend(mode: Mode = 'light') {
	const labels = ['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'];
	return DENSITY_RAMP[mode].map((color, i) => ({ color, label: labels[i] }));
}

// --- Thermal: the heatmap field -------------------------------------------
// Ciano → âmbar → vermelho, os valores exatos do mapa React.
//
// ⚠️ Isto contraria a regra "magnitude = uma matiz só" da ADR-004, e é uma
// exceção **pedida explicitamente** e mantida de propósito. A razão é que um
// campo contínuo de heatmap não se lê como uma escala de barras: o olho segue a
// progressão térmica (frio → quente) muito melhor do que degraus de luminância
// de uma cor só, que sobre um basemap viram uma mancha indistinta. A rampa de
// matiz única continua valendo para célula de grade, coroplético e para o
// heatmap temporal — onde há borda separando cada célula do fundo.
export const THERMAL = {
	light: ['hsl(187, 71%, 45%)', 'hsl(45, 93%, 47%)', 'hsl(0, 84%, 60%)'],
	dark: ['hsl(187, 71%, 50%)', 'hsl(45, 93%, 52%)', 'hsl(0, 84%, 63%)']
} as const;

/** Legenda do heatmap — os mesmos três degraus que a camada pinta. */
export function thermalLegend(mode: Mode = 'light') {
	const labels = ['Baixa', 'Média', 'Alta'];
	return THERMAL[mode].map((color, i) => ({ color, label: labels[i] }));
}

// --- Severity: the state of a single incident -----------------------------
// Os valores EXATOS do mapa React. São as mesmas três matizes da rampa térmica
// do heatmap — e isso é deliberado no design original: o vermelho quer dizer o
// mesmo ("mais grave"/"mais denso") nos dois lugares, então o olho aprende a
// escala uma vez e a reusa entre os modos do mapa.
//
// A versão anterior usava um vermelho-tijolo escuro e um azul mais frio, que
// ficavam apagados sobre o basemap. Estes são saturados de propósito: um ponto
// de 4–8 px precisa de croma alto para existir contra ruas e quadras.
export const SEVERITY = {
	light: {
		fatal: 'hsl(0, 84%, 60%)',
		injury: 'hsl(45, 93%, 47%)',
		none: 'hsl(187, 71%, 45%)'
	},
	dark: {
		fatal: 'hsl(0, 84%, 63%)',
		injury: 'hsl(45, 93%, 52%)',
		none: 'hsl(187, 71%, 50%)'
	}
} as const;

/** Legend rows for severity — same constants the layers paint with. */
export function severityLegend(mode: Mode = 'light') {
	const s = SEVERITY[mode];
	return [
		{ color: s.fatal, label: 'Com mortes' },
		{ color: s.injury, label: 'Com feridos' },
		{ color: s.none, label: 'Sem vítimas' }
	];
}

// --- Diverging: polarity (o mapa de diferença entre períodos) --------------
// Duas matizes + cinza neutro no meio, com croma crescendo do centro para as
// pontas. Azul = caiu, vermelho = subiu, cinza = estável.
//
// Verificado por script (não no olho):
//   meio neutro — croma 0.005 nos dois modos
//   croma monótono do centro para as pontas — PASS nos dois braços
//   pontas distinguíveis — CVD ΔE 21.1 claro / 18.0 escuro, normal 28.7 / 24.7
//
// ⚠️ Rodar o validador CATEGÓRICO nesta rampa vai falhar por construção (ela
// atravessa a banda de lightness de propósito). A porta de uma divergente é
// neutralidade do meio + monotonicidade por braço, não separação adjacente.
export const DIVERGING = {
	light: ['#2166ac', '#83aed4', '#f0efeb', '#e08a76', '#b2182b'],
	dark: ['#5a9bd4', '#3a6d99', '#3a3a37', '#a8503f', '#e0685a']
} as const;

/** Cor de um balde de -2 a +2. O índice 2 é o centro neutro. */
export function divergingColor(bucket: number, mode: Mode = 'light'): string {
	const ramp = DIVERGING[mode];
	const index = Math.min(4, Math.max(0, bucket + 2));
	return ramp[index];
}

/** Legenda da divergente — os mesmos cinco degraus que o mapa pinta. */
export function divergingLegend(mode: Mode = 'light') {
	const labels = ['Caiu muito', 'Caiu', 'Estável', 'Subiu', 'Subiu muito'];
	return DIVERGING[mode].map((color, i) => ({ color, label: labels[i] }));
}

// --- Categorical: identity ------------------------------------------------
// Fixed slot order, assigned by entity and NEVER by rank — a filter that drops
// a series must not repaint the survivors. Three slots is the whole budget: the
// only genuinely multi-series chart is the trend line. Everything else in this
// app (types, neighborhoods) is single-series and takes `SINGLE` below.
//
// Validated (dataviz/scripts/validate_palette.js):
//   light #2a78d6,#eb6834,#1baf7a → all checks pass, worst adjacent CVD ΔE 9.2
//   dark  #3987e5,#d95926,#199e70 → all checks pass, worst adjacent CVD ΔE 9.4
//
// ⚠️ Light slot 3 (#1baf7a) carries a contrast WARN at 2.74:1 vs the light
// surface. That is NOT dismissable: any chart using slot 3 must ship a legend
// plus direct labels (which the trend chart does). Darkening it is not an
// option — #0f8a5f drops CVD separation to ΔE 5.2, a hard fail.
export const SERIES = {
	light: ['#2a78d6', '#eb6834', '#1baf7a'],
	dark: ['#3987e5', '#d95926', '#199e70']
} as const;

/** The one color for a single-series chart (type ranking, neighborhood bars). */
export const SINGLE = {
	light: '#2a78d6',
	dark: '#3987e5'
} as const;

// --- Status: state --------------------------------------------------------
// Reserved. Never used as a series color. Always paired with an icon + text —
// never color alone (see dataState.ts, which classifies which one applies).
export const STATUS = {
	light: { ok: '#0f8a5f', stale: '#b8860b', error: '#c0392b' },
	dark: { ok: '#199e70', stale: '#d4a017', error: '#e05a4a' }
} as const;

// --- Accent ---------------------------------------------------------------
// ONE job: the current selection. Not a brand wash, not a chart series, not a
// focus ring on every control. If it appears twice on screen, something is
// wrong.
export const ACCENT = {
	light: '#c2410c',
	dark: '#f97316'
} as const;
