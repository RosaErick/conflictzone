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
	INK,
	severityLegend as severityLegendFromPalette,
	type Mode
} from '$lib/viz/colors';
import type { Incident } from '$lib/data/ui-types';
import { STEP_PROPERTY, choroplethFillColor, choroplethFillOpacity } from '$lib/map/choropleth';
import type { DisplayMode } from './mapState';

export const SOURCE_POINTS = 'incidents';
/** Pontos crus, sem cluster, só para o campo de calor. */
export const SOURCE_HEAT = 'incidents-heat';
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

/**
 * Degraus da rampa usados pelos três níveis de agrupamento.
 *
 * `2 · 3 · 4`, não `1 · 3 · 4`: desde que o agrupamento virou **anel vazado**, a
 * cor existe só como traço de 2.5 px, e o degrau mais claro da rampa
 * simplesmente não tem corpo sobre um basemap claro. Preenchimento perdoa cor
 * pálida; contorno não.
 */
const CLUSTER_STEPS = [2, 3, 4] as const;

export interface LegendRow {
	color: string;
	label: string;
}

// --- Pontos e agrupamentos ------------------------------------------------

/**
 * Cor do agrupamento por quantidade.
 *
 * Rampa sequencial de matiz única, em degraus BEM separados (1 · 3 · 4) — e não
 * as matizes da gravidade. Isso corrige duas coisas de uma vez:
 *
 * 1. Com degraus vizinhos (1 · 2 · 4), "menos de 5" e "5 a 9" eram dois tons de
 *    laranja separados só por luminância, indistinguíveis lado a lado.
 * 2. Com as matizes térmicas, o agrupamento "10 ou mais" caía no MESMO vermelho
 *    da ocorrência "com mortes" — duas leituras diferentes na mesma cor.
 *
 * Agrupamento é **magnitude** (quantas ocorrências a bolha junta); gravidade é
 * **estado**. Funções diferentes pedem paletas diferentes: laranja sequencial
 * para a contagem, ciano/âmbar/vermelho para o estado.
 */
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
		{ color: ramp[CLUSTER_STEPS[1]], label: `${CLUSTER_BREAKS[0]} a ${CLUSTER_BREAKS[1] - 1}` },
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

// --- Ícone quadrado da ocorrência individual -------------------------------
//
// A camada `circle` do MapLibre só desenha círculo. Para a ocorrência individual
// ser **quadrada** — e portanto distinguível do anel do agrupamento por FORMA, e
// não só por preenchimento — ela vira uma camada `symbol` com ícones gerados em
// tempo de execução e registrados por `map.addImage`.
//
// Três imagens pré-coloridas (uma por gravidade) em vez de uma SDF tingida por
// expressão: SDF suaviza a borda e come justamente o canto, que é a informação
// aqui. Imagem crua sai com o quadrado nítido.

export const ICON_BY_SEVERITY = {
	fatal: 'cz-sq-fatal',
	injury: 'cz-sq-injury',
	none: 'cz-sq-none'
} as const;

/** Resolve qualquer notação CSS de cor para [r,g,b] com um canvas de 1×1. */
function toRGB(color: string): [number, number, number] {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 1;
	const ctx = canvas.getContext('2d');
	if (!ctx) return [0, 0, 0];
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
	return [r, g, b];
}

/**
 * Quadrado sólido com contorno, como imagem crua RGBA.
 *
 * `size` é em pixels de imagem; com `pixelRatio: 2` no `addImage` o mapa desenha
 * na metade disso, então a marca sai nítida em tela retina.
 */
export function squareIcon(fill: string, stroke: string, size = 20, border = 3) {
	const [fr, fg, fb] = toRGB(fill);
	const [sr, sg, sb] = toRGB(stroke);
	const data = new Uint8ClampedArray(size * size * 4);
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const edge = x < border || y < border || x >= size - border || y >= size - border;
			const i = (y * size + x) * 4;
			data[i] = edge ? sr : fr;
			data[i + 1] = edge ? sg : fg;
			data[i + 2] = edge ? sb : fb;
			data[i + 3] = 255;
		}
	}
	return { width: size, height: size, data };
}

/** Os três ícones do tema, prontos para `addImage`. */
export function severityIcons(mode: Mode) {
	const s = SEVERITY[mode];
	const stroke = SURFACE[mode];
	return [
		[ICON_BY_SEVERITY.fatal, squareIcon(s.fatal, stroke)],
		[ICON_BY_SEVERITY.injury, squareIcon(s.injury, stroke)],
		[ICON_BY_SEVERITY.none, squareIcon(s.none, stroke)]
	] as const;
}

/** Qual ícone cada ocorrência usa — mesma classificação de `severityColor`. */
export function severityIcon(): unknown[] {
	return [
		'case',
		['>', ['get', 'fatalities'], 0],
		ICON_BY_SEVERITY.fatal,
		['>', ['get', 'injuries'], 0],
		ICON_BY_SEVERITY.injury,
		ICON_BY_SEVERITY.none
	];
}

/** Gravidade também cresce em tamanho — cor nunca é o único indicador. */
export function severityIconSize(): unknown[] {
	return ['case', ['>', ['get', 'fatalities'], 0], 1, ['>', ['get', 'injuries'], 0], 0.82, 0.66];
}

// --- Densidade ------------------------------------------------------------

/**
 * Peso de cada ocorrência no campo de calor.
 *
 * ## Por que o heatmap NÃO usa `/occurrences/density/`
 *
 * A camada `heatmap` do MapLibre já faz a própria estimativa de densidade: ela
 * soma um kernel gaussiano por feature dentro do `heatmap-radius`. Entregar a
 * ela a **grade agregada** do backend bina o dado duas vezes — e como as células
 * são centros num reticulado regular (0.02° ≈ 2 km no zoom da cidade), o
 * resultado é literalmente uma malha de bolhas igualmente espaçadas. Fica com
 * cara de xadrez, não de mapa de calor.
 *
 * Pontos crus dão o campo orgânico, com núcleos onde as ocorrências realmente
 * se acumulam. É o que o mapa React desenhava — por acidente, via o fallback que
 * existia porque a query de densidade nunca disparava lá — e é a entrada certa
 * para esta camada.
 *
 * Peso 1 por ocorrência: quem acumula é o kernel, não o dado. O
 * `heatmap-intensity` faz o ajuste por zoom.
 *
 * A grade agregada continua sendo a fonte certa para **contagem por célula** —
 * o coroplético e o heatmap temporal —, onde há borda separando cada célula do
 * fundo e o reticulado é a informação, não um artefato.
 */
export function heatmapWeight(): number {
	// Peso 1 por ocorrência, constante.
	//
	// O React interpolava `count` de 0→0 até 20→1, o que faz cada ocorrência
	// pesar 0.05 — uma fórmula pensada para células com contagem, aplicada a
	// pontos cujo `count` era sempre 1. Lá passava despercebido porque a viewport
	// tinha milhares de pontos e o kernel somava assim mesmo; com o recorte
	// padrão (dezenas de ocorrências) o campo simplesmente não aparece.
	//
	// Quem acumula é o kernel da camada, e quem ajusta por zoom é o
	// `heatmap-intensity`. O peso não precisa fazer esse trabalho.
	return 1;
}

export function heatmapIntensity(): unknown[] {
	// Abaixo do React (1→3): com peso 1 por ocorrência o campo satura rápido e
	// vira mancha sólida. Mais fraco, o gradiente volta a ter faixa de leitura.
	return ['interpolate', ['linear'], ['zoom'], 9, 0.5, 15, 1.6];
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

/** Pontos crus para o campo de calor — sem propriedades, só geometria. */
export function toHeatGeoJSON(incidents: readonly Incident[]) {
	return {
		type: 'FeatureCollection' as const,
		features: incidents
			.filter((i) => Number.isFinite(i.longitude) && Number.isFinite(i.latitude))
			.map((i) => ({
				type: 'Feature' as const,
				properties: {},
				geometry: { type: 'Point' as const, coordinates: [i.longitude, i.latitude] }
			}))
	};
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
			// `SOURCE_HEAT` é a fonte SEM cluster. Apontar para `SOURCE_POINTS`
			// não serve: aquela tem clustering ligado, e um heatmap sobre fonte
			// clusterizada enxerga bolhas de cluster, não ocorrências. O React
			// mantinha a mesma separação (`incidents-heat`).
			type: 'heatmap',
			source: SOURCE_HEAT,
			layout: hidden,
			paint: {
				'heatmap-weight': heatmapWeight(),
				'heatmap-intensity': heatmapIntensity(),
				'heatmap-color': heatmapColor(theme),
				'heatmap-radius': heatmapRadius(),
				'heatmap-opacity': 0.65
			}
		},
		{
			id: LAYER_CLUSTERS,
			type: 'circle',
			source: SOURCE_POINTS,
			filter: ['has', 'point_count'],
			layout: hidden,
			// Agrupamento = anel VAZADO com o número dentro. Ocorrência individual =
			// ponto SÓLIDO pequeno. Antes as duas eram bolha cheia e só o tamanho
			// separava, o que confundia — principalmente quando um agrupamento
			// pequeno e uma ocorrência com mortes ficavam do mesmo tamanho.
			//
			// Vazado contra sólido é uma diferença de FORMA, que sobrevive ao
			// daltonismo, ao zoom e à impressão em preto e branco; tamanho e cor
			// sozinhos não sobrevivem a nenhum dos três.
			paint: {
				'circle-color': SURFACE[theme],
				'circle-opacity': 0.92,
				'circle-radius': clusterRadius(),
				'circle-stroke-width': 2.5,
				'circle-stroke-color': clusterColor(theme)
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
			// Tinta, não superfície: o anel agora é vazado e o número fica sobre o
			// fundo do mapa, não sobre a bolha cheia.
			paint: {
				'text-color': INK[theme],
				'text-halo-color': SURFACE[theme],
				'text-halo-width': 1.2
			}
		},
		{
			id: LAYER_POINTS,
			// `symbol`, não `circle`: a ocorrência individual é um QUADRADO, para não
			// ser confundida com o anel do agrupamento. Círculo contra círculo obriga
			// o leitor a comparar preenchimento e tamanho; quadrado contra anel se
			// resolve num relance (ADR-014).
			type: 'symbol',
			source: SOURCE_POINTS,
			filter: ['!', ['has', 'point_count']],
			layout: {
				...hidden,
				'icon-image': severityIcon(),
				'icon-size': severityIconSize(),
				// Sem isto o MapLibre esconde ícones que se tocam, e ocorrências
				// próximas — o caso comum aqui — sumiriam do mapa.
				'icon-allow-overlap': true,
				'icon-ignore-placement': true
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
