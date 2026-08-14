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
 * São DUAS funções diferentes, e por isso duas paletas:
 *
 * - **Magnitude** — quantas ocorrências o agrupamento junta, e quão densa é a
 *   célula. Rampa sequencial de matiz única (`DENSITY_RAMP`).
 * - **Estado** — esta ocorrência teve mortes, feridos, ou nenhum. Três matizes
 *   distintas (`SEVERITY`).
 *
 * A versão anterior tratava gravidade como magnitude e pintava os três estados
 * como degraus do mesmo laranja. Em ponto de 4–8 px isso é indistinguível: todo
 * o mapa lia como uma cor só. Estado não é quantidade, e a diferença tem que
 * estar na matiz, não só no tamanho.
 */
import {
	DENSITY_RAMP,
	SEVERITY,
	THERMAL,
	SURFACE,
	severityLegend as severityLegendFromPalette,
	type Mode
} from '$lib/viz/colors';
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

/**
 * Cor de um ponto por gravidade.
 *
 * Usa `SEVERITY` (três matizes distintas), NÃO degraus do ramp sequencial.
 * Gravidade é **estado** — tem mortes / tem feridos / não tem —, não magnitude.
 * Pintar os três como degraus de um laranja só deixava todo ponto do mapa com a
 * mesma aparência, que era a queixa. Ver a nota de validação em viz/colors.ts.
 */
export function severityColor(mode: Mode = 'light'): unknown[] {
	const s = SEVERITY[mode];
	return [
		'case',
		['>', ['get', 'fatalities'], 0],
		s.fatal,
		['>', ['get', 'injuries'], 0],
		s.injury,
		s.none
	];
}

/** A gravidade também cresce em tamanho: cor nunca é o único indicador. */
export function severityRadius(): unknown[] {
	return ['case', ['>', ['get', 'fatalities'], 0], 8, ['>', ['get', 'injuries'], 0], 6, 4];
}

export function severityLegend(mode: Mode = 'light'): LegendRow[] {
	return severityLegendFromPalette(mode);
}

// --- Densidade ------------------------------------------------------------

/**
 * Peso da célula, normalizado pela célula MAIS CHEIA do recorte atual.
 *
 * Um teto fixo era o que tornava a densidade inútil: com o teto em 20 e as
 * células reais vindo com 1–3 ocorrências, todo peso caía em ~0.05 e o heatmap
 * ficava praticamente invisível. O recorte de um mês no Rio tem dezenas de
 * ocorrências, não centenas por célula — o teto tem que vir do dado.
 *
 * `maxCount` é saneado para no mínimo 1 (recorte vazio não pode virar divisão
 * por zero nem peso infinito).
 */
export function heatmapWeight(maxCount = 1): unknown[] {
	const top = Math.max(1, maxCount);
	return ['interpolate', ['linear'], ['coalesce', ['get', 'count'], 1], 0, 0, top, 1];
}

/** Maior `count` entre as células — o teto de normalização do peso. */
export function maxCellCount(cells: readonly DensityFeature[] | undefined): number {
	if (!cells?.length) return 1;
	let top = 1;
	for (const cell of cells) {
		const count = Number((cell as { properties?: { count?: unknown } }).properties?.count);
		if (Number.isFinite(count) && count > top) top = count;
	}
	return top;
}

export function heatmapIntensity(): unknown[] {
	// Valores do React.
	return ['interpolate', ['linear'], ['zoom'], 9, 1, 15, 3];
}

/** Raio do React: 12 → 20 → 30 conforme o zoom. */
export function heatmapRadius(): unknown[] {
	return ['interpolate', ['linear'], ['zoom'], 9, 12, 13, 20, 16, 30];
}

/**
 * Fonte única dos degraus do heatmap: o gradiente e a legenda leem daqui, e é
 * isso que mantém o AC-5 estrutural em vez de uma promessa.
 */
export function heatmapSteps(mode: Mode = 'light'): readonly string[] {
	return THERMAL[mode];
}

/**
 * Rampa térmica, com os pontos de parada do mapa React: transparente em 0, frio
 * em 0.2, médio em 0.5, quente em 1.
 */
export function heatmapColor(mode: Mode = 'light'): unknown[] {
	const ramp = heatmapSteps(mode);
	return [
		'interpolate',
		['linear'],
		['heatmap-density'],
		0,
		'rgba(0,0,0,0)',
		0.2,
		ramp[0],
		0.5,
		ramp[1],
		1,
		ramp[2]
	];
}

export function densityLegendRows(mode: Mode = 'light'): LegendRow[] {
	// Mesmos degraus do gradiente, na mesma ordem — o AC-5 é estrutural.
	const labels = ['Baixa', 'Média', 'Alta'];
	return heatmapSteps(mode).map((color, i) => ({ color, label: labels[i] }));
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
