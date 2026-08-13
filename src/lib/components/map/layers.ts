/**
 * As camadas do mapa e as legendas que as descrevem, **construídas das mesmas
 * constantes** (`lib/viz/colors.ts`). É essa co-locação que torna o AC-5
 * estrutural em vez de uma promessa: a legenda não tem de onde tirar um hex que
 * a camada não use.
 *
 * Módulo puro — devolve expressões do MapLibre como arrays crus, sem importar
 * MapLibre. Quem pinta faz o cast.
 *
 * ## Cor aqui segue a função (ADR-004)
 *
 * Os dois codificadores deste mapa são **magnitude**: quantas ocorrências o
 * agrupamento junta, e quão grave foi a ocorrência (nenhuma vítima → feridos →
 * mortos). Magnitude é rampa sequencial de matiz única — a mesma, nos dois
 * casos. O que separa uma leitura da outra não é matiz (seria inventar cor e
 * quebrar a paleta validada): é a **marca** — bolha grande com número contra
 * ponto pequeno — e a legenda, que rotula cada uma.
 */
import { DENSITY_RAMP, SURFACE, type Mode } from '$lib/viz/colors';
import type { Incident } from '$lib/data/ui-types';
import type { DensityFeature } from '$lib/data/api-types';
import { STEP_PROPERTY, choroplethFillColor, choroplethFillOpacity } from '$lib/map/choropleth';
import type { DisplayMode } from './mapState';

export const SOURCE_POINTS = 'incidents';
export const SOURCE_DENSITY = 'incidents-density';
export const SOURCE_HOODS = 'neighborhoods';

export const LAYER_CLUSTERS = 'clusters';
export const LAYER_CLUSTER_COUNT = 'cluster-count';
export const LAYER_POINTS = 'unclustered-point';
export const LAYER_HEATMAP = 'heatmap';
export const LAYER_HOODS_FILL = 'neighborhoods-fill';
export const LAYER_HOODS_LINE = 'neighborhoods-line';
export const LAYER_HOODS_LINE_NODATA = 'neighborhoods-line-nodata';

/** Quebras de agrupamento herdadas do mapa React (AC-4). */
export const CLUSTER_BREAKS = [5, 10] as const;

/** Degraus da rampa usados por cada nível de agrupamento e de gravidade. */
const CLUSTER_STEPS = [1, 2, 4] as const;
const SEVERITY_STEPS = { none: 1, injuries: 2, fatalities: 4 } as const;

export interface LegendRow {
	color: string;
	label: string;
}

// --- Pontos e agrupamentos ------------------------------------------------

export function clusterColor(mode: Mode = 'light'): unknown[] {
	const ramp = DENSITY_RAMP[mode];
	return [
		'step',
		['get', 'point_count'],
		ramp[CLUSTER_STEPS[0]],
		CLUSTER_BREAKS[0],
		ramp[CLUSTER_STEPS[1]],
		CLUSTER_BREAKS[1],
		ramp[CLUSTER_STEPS[2]]
	];
}

export function clusterRadius(): unknown[] {
	return ['step', ['get', 'point_count'], 16, CLUSTER_BREAKS[0], 24, CLUSTER_BREAKS[1], 32];
}

export function clusterLegend(mode: Mode = 'light'): LegendRow[] {
	const ramp = DENSITY_RAMP[mode];
	return [
		{ color: ramp[CLUSTER_STEPS[0]], label: `Menos de ${CLUSTER_BREAKS[0]}` },
		{
			color: ramp[CLUSTER_STEPS[1]],
			label: `${CLUSTER_BREAKS[0]} a ${CLUSTER_BREAKS[1] - 1}`
		},
		{ color: ramp[CLUSTER_STEPS[2]], label: `${CLUSTER_BREAKS[1]} ou mais` }
	];
}

export function severityColor(mode: Mode = 'light'): unknown[] {
	const ramp = DENSITY_RAMP[mode];
	return [
		'case',
		['>', ['get', 'fatalities'], 0],
		ramp[SEVERITY_STEPS.fatalities],
		['>', ['get', 'injuries'], 0],
		ramp[SEVERITY_STEPS.injuries],
		ramp[SEVERITY_STEPS.none]
	];
}

/** A gravidade também cresce em tamanho: cor nunca é o único indicador. */
export function severityRadius(): unknown[] {
	return ['case', ['>', ['get', 'fatalities'], 0], 8, ['>', ['get', 'injuries'], 0], 6, 4];
}

export function severityLegend(mode: Mode = 'light'): LegendRow[] {
	const ramp = DENSITY_RAMP[mode];
	return [
		{ color: ramp[SEVERITY_STEPS.fatalities], label: 'Com mortes' },
		{ color: ramp[SEVERITY_STEPS.injuries], label: 'Com feridos' },
		{ color: ramp[SEVERITY_STEPS.none], label: 'Sem vítimas' }
	];
}

// --- Densidade ------------------------------------------------------------

/**
 * Peso da célula: a contagem que veio de `/occurrences/density/`. Célula sem
 * `count` pesa 1 — mas isso não deve acontecer: a fonte da densidade é a grade
 * agregada, não ponto cru (era esse o fallback silencioso do repo React).
 */
export function heatmapWeight(): unknown[] {
	return ['interpolate', ['linear'], ['coalesce', ['get', 'count'], 1], 0, 0, 20, 1];
}

export function heatmapIntensity(): unknown[] {
	return ['interpolate', ['linear'], ['zoom'], 9, 1, 15, 3];
}

export function heatmapRadius(): unknown[] {
	return ['interpolate', ['linear'], ['zoom'], 9, 12, 13, 20, 16, 30];
}

/** Rampa do heatmap: transparente no zero, e os cinco degraus da sequencial. */
export function heatmapColor(mode: Mode = 'light'): unknown[] {
	const ramp = DENSITY_RAMP[mode];
	return [
		'interpolate',
		['linear'],
		['heatmap-density'],
		0,
		'rgba(0,0,0,0)',
		...ramp.flatMap((color, i) => [(i + 1) / ramp.length, color])
	];
}

export function densityLegendRows(mode: Mode = 'light'): LegendRow[] {
	const labels = ['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'];
	return DENSITY_RAMP[mode].map((color, i) => ({ color, label: labels[i] }));
}

// --- GeoJSON --------------------------------------------------------------

export function toPointsGeoJSON(incidents: readonly Incident[]) {
	return {
		type: 'FeatureCollection' as const,
		features: incidents
			.filter(
				(incident) =>
					Number.isFinite(incident.longitude) && Number.isFinite(incident.latitude)
			)
			.map((incident) => ({
				type: 'Feature' as const,
				properties: {
					id: incident.id,
					type: incident.type,
					neighborhood: incident.neighborhood,
					fatalities: incident.fatalities,
					injuries: incident.injuries
				},
				geometry: {
					type: 'Point' as const,
					coordinates: [incident.longitude, incident.latitude]
				}
			}))
	};
}

export function toDensityGeoJSON(cells: readonly DensityFeature[] | undefined) {
	return { type: 'FeatureCollection' as const, features: cells ? [...cells] : [] };
}

// --- As camadas, como dado ------------------------------------------------
// Declarativas de propósito: assim a especificação da camada é inspecionável
// por teste, e o componente vira um laço em vez de duzentas linhas de
// `addLayer`. Todas nascem invisíveis — o efeito de modo acende a do momento.

export interface LayerSpec {
	id: string;
	type: string;
	source: string;
	filter?: unknown[];
	layout?: Record<string, unknown>;
	paint?: Record<string, unknown>;
}

/** Quais camadas cada modo acende. */
export const LAYERS_BY_MODE: Record<DisplayMode, string[]> = {
	pontos: [LAYER_CLUSTERS, LAYER_CLUSTER_COUNT, LAYER_POINTS],
	heatmap: [LAYER_HEATMAP],
	coropletico: [LAYER_HOODS_FILL, LAYER_HOODS_LINE, LAYER_HOODS_LINE_NODATA]
};

/** Ordem importa: o coroplético é fundo, não marca — entra primeiro. */
export function mapLayers(theme: Mode = 'light'): LayerSpec[] {
	const hidden = { visibility: 'none' };
	const hoodLine = DENSITY_RAMP[theme][4];
	return [
		{
			id: LAYER_HOODS_FILL,
			type: 'fill',
			source: SOURCE_HOODS,
			layout: hidden,
			paint: {
				'fill-color': choroplethFillColor(theme),
				'fill-opacity': choroplethFillOpacity()
			}
		},
		{
			id: LAYER_HOODS_LINE,
			type: 'line',
			source: SOURCE_HOODS,
			filter: ['has', STEP_PROPERTY],
			layout: hidden,
			paint: { 'line-color': hoodLine, 'line-width': 0.6, 'line-opacity': 0.4 }
		},
		{
			// Bairro sem dado: tracejado e sem preenchimento (AC-7).
			id: LAYER_HOODS_LINE_NODATA,
			type: 'line',
			source: SOURCE_HOODS,
			filter: ['!', ['has', STEP_PROPERTY]],
			layout: hidden,
			paint: {
				'line-color': hoodLine,
				'line-width': 0.6,
				'line-opacity': 0.5,
				'line-dasharray': [2, 2]
			}
		},
		{
			id: LAYER_HEATMAP,
			type: 'heatmap',
			source: SOURCE_DENSITY,
			layout: hidden,
			paint: {
				'heatmap-weight': heatmapWeight(),
				'heatmap-intensity': heatmapIntensity(),
				'heatmap-color': heatmapColor(theme),
				'heatmap-radius': heatmapRadius(),
				'heatmap-opacity': 0.85
			}
		},
		{
			id: LAYER_CLUSTERS,
			type: 'circle',
			source: SOURCE_POINTS,
			filter: ['has', 'point_count'],
			layout: hidden,
			paint: {
				'circle-color': clusterColor(theme),
				'circle-radius': clusterRadius(),
				'circle-stroke-width': 1.5,
				'circle-stroke-color': SURFACE[theme]
			}
		},
		{
			id: LAYER_CLUSTER_COUNT,
			type: 'symbol',
			source: SOURCE_POINTS,
			filter: ['has', 'point_count'],
			layout: {
				...hidden,
				'text-field': ['get', 'point_count_abbreviated'],
				'text-font': ['Noto Sans Regular'],
				'text-size': 12
			},
			paint: { 'text-color': SURFACE[theme] }
		},
		{
			id: LAYER_POINTS,
			type: 'circle',
			source: SOURCE_POINTS,
			filter: ['!', ['has', 'point_count']],
			layout: hidden,
			paint: {
				'circle-color': severityColor(theme),
				'circle-radius': severityRadius(),
				'circle-stroke-width': 1,
				'circle-stroke-color': SURFACE[theme]
			}
		}
	];
}

/**
 * O que repintar quando o tema troca. O WebGL não lê CSS var, então a troca é
 * explícita — e sai da mesma fonte que a legenda lê (AC-5).
 */
export function themePaint(theme: Mode): [layer: string, property: string, value: unknown][] {
	return mapLayers(theme).flatMap((layer) =>
		Object.entries(layer.paint ?? {}).map(
			([property, value]) => [layer.id, property, value] as [string, string, unknown]
		)
	);
}
