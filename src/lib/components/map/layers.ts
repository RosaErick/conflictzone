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
	ACCENT,
	DIVERGING,
	DENSITY_RAMP,
	SEVERITY,
	THERMAL,
	SURFACE,
	INK,
	severityLegend as severityLegendFromPalette,
	type Mode
} from '$lib/viz/colors';
import type { Incident } from '$lib/data/ui-types';
import { FAMILIES, familyOf } from '$lib/data/occurrenceFamily';
import { ICON_ID } from '$lib/viz/icons';
 import type { CellDelta } from '$lib/data/comparison';
import { STEP_PROPERTY, choroplethFillColor, choroplethFillOpacity } from '$lib/map/choropleth';
import type { DisplayMode } from './mapState';

export const SOURCE_POINTS = 'incidents';
/** Pontos crus, sem cluster, só para o campo de calor. */
export const SOURCE_HEAT = 'incidents-heat';
/** Células com a diferença entre dois períodos — modo comparar. */
export const SOURCE_DIFF = 'period-diff';
/** Pontos crus de cada período comparado — alimentam a cortina. */
export const SOURCE_HEAT_A = 'compare-heat-a';
export const SOURCE_HEAT_B = 'compare-heat-b';
export const SOURCE_HOODS = 'neighborhoods';
/** Rótulos editoriais dos bairros de topo, desenhados sobre o mapa. */
export const SOURCE_ANNOTATIONS = 'annotations';

export const LAYER_CLUSTERS = 'clusters';
export const LAYER_CLUSTER_COUNT = 'cluster-count';
export const LAYER_POINTS = 'unclustered-point';
export const LAYER_HEATMAP = 'heatmap';
export const LAYER_HOODS_FILL = 'neighborhoods-fill';
export const LAYER_HOODS_LINE = 'neighborhoods-line';
export const LAYER_HOODS_LINE_NODATA = 'neighborhoods-line-nodata';
export const LAYER_ANNOTATIONS = 'annotations-label';
/** Anel de destaque em volta da ocorrência vinda da tabela. */
export const LAYER_HIGHLIGHT = 'highlight-ring';
export const LAYER_DIFF = 'period-diff-cells';
export const LAYER_CURTAIN_A = 'curtain-a';
export const LAYER_CURTAIN_B = 'curtain-b';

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
export function clusterColors(mode: Mode = 'light'): readonly [string, string, string] {
	const ramp = DENSITY_RAMP[mode];
	return [ramp[CLUSTER_STEPS[0]], ramp[CLUSTER_STEPS[1]], ramp[CLUSTER_STEPS[2]]] as const;
}

/** Ids dos três hexágonos, um por faixa de contagem. */
export const HEX_ICONS = ['cz-hex-1', 'cz-hex-2', 'cz-hex-3'] as const;

/** Tamanho da imagem de cada faixa — faixa maior, hexágono maior. */
const HEX_SIZES = [68, 92, 120] as const;

/** Os três hexágonos do tema, prontos para `addImage`. */
export function clusterIcons(mode: Mode) {
	const colors = clusterColors(mode);
	const fill = SURFACE[mode];
	return HEX_ICONS.map(
		(id, i) => [id, hexIcon(colors[i], fill, HEX_SIZES[i], i === 0 ? 5 : 6)] as const
	);
}

/** Qual hexágono cada agrupamento usa — mesmas quebras da legenda. */
export function clusterIcon(): unknown[] {
	return [
		'step',
		['get', 'point_count'],
		HEX_ICONS[0],
		CLUSTER_BREAKS[0],
		HEX_ICONS[1],
		CLUSTER_BREAKS[1],
		HEX_ICONS[2]
	];
}

export function clusterRadius(): unknown[] {
	return ['step', ['get', 'point_count'], 16, CLUSTER_BREAKS[0], 24, CLUSTER_BREAKS[1], 32];
}

export function clusterLegend(mode: Mode = 'light'): LegendRow[] {
	const [low, mid, high] = clusterColors(mode);
	return [
		{ color: low, label: `Menos de ${CLUSTER_BREAKS[0]}` },
		{ color: mid, label: `${CLUSTER_BREAKS[0]} a ${CLUSTER_BREAKS[1] - 1}` },
		{ color: high, label: `${CLUSTER_BREAKS[1]} ou mais` }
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

/** As três gravidades, na ordem da legenda. */
export const SEVERITIES = ['fatal', 'injury', 'none'] as const;
export type Severity = (typeof SEVERITIES)[number];

/** A gravidade de uma ocorrência — mesma classificação que pinta a marca. */
export function severityOf(incident: Incident): Severity {
	if (incident.fatalities > 0) return 'fatal';
	if (incident.injuries > 0) return 'injury';
	return 'none';
}

/**
 * Filtra as ocorrências pelas gravidades ativas na legenda.
 *
 * Filtra o **dado**, não a camada. Filtrar só a camada de pontos deixaria os
 * agrupamentos contando ocorrências invisíveis — o hexágono diria "8" com
 * três pontos escondidos dentro. O clustering é recalculado a partir do
 * GeoJSON, então cortar aqui mantém contagem e desenho de acordo.
 */
export function filterBySeverity(
	incidents: readonly Incident[],
	active: ReadonlySet<Severity>
): readonly Incident[] {
	if (active.size === 0 || active.size === SEVERITIES.length) return incidents;
	return incidents.filter((incident) => active.has(severityOf(incident)));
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

/**
 * Desenha uma forma num canvas e devolve a imagem crua para `addImage`.
 *
 * Canvas em vez de rasterizar à mão: dá antialiasing de graça, que é o que
 * mantém a diagonal do hexágono limpa em tamanho pequeno.
 */
function shapeIcon(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void) {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (!ctx) return { width: size, height: size, data: new Uint8ClampedArray(size * size * 4) };
	draw(ctx, size);
	const { data } = ctx.getImageData(0, 0, size, size);
	return { width: size, height: size, data };
}

/** Quadrado sólido com contorno — a ocorrência individual. */
export function squareIcon(fill: string, stroke: string, size = 20, border = 3) {
	return shapeIcon(size, (ctx, s) => {
		const half = border / 2;
		ctx.fillStyle = fill;
		ctx.fillRect(half, half, s - border, s - border);
		ctx.lineWidth = border;
		ctx.strokeStyle = stroke;
		ctx.strokeRect(half, half, s - border, s - border);
	});
}

/**
 * Hexágono de topo plano — o agrupamento.
 *
 * Hexágono é a forma canônica de **agregação espacial** (é o que um hexbin
 * desenha), o que faz a marca dizer "isto é um balde de várias" antes de
 * qualquer legenda. E resolve o problema que o anel não resolvia: contra o
 * quadrado da ocorrência individual, dois círculos ainda pediam comparação de
 * preenchimento e diâmetro — hexágono contra quadrado se separa num relance.
 *
 * Topo plano, e não de ponta: dá mais largura útil no meio, que é onde o número
 * fica. Preenchido com a superfície e contornado pela cor, para o número
 * continuar legível sobre fundo opaco em vez de sobre o basemap.
 */
export function hexIcon(stroke: string, fill: string, size = 72, border = 5) {
	return shapeIcon(size, (ctx, s) => {
		const cx = s / 2;
		const cy = s / 2;
		const r = (s - border) / 2;
		ctx.beginPath();
		for (let i = 0; i < 6; i++) {
			// Começa em 0° → vértices na esquerda e na direita, arestas planas em
			// cima e embaixo.
			const angle = (Math.PI / 3) * i;
			const x = cx + r * Math.cos(angle);
			const y = cy + r * Math.sin(angle);
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.closePath();
		ctx.fillStyle = fill;
		ctx.fill();
		ctx.lineWidth = border;
		ctx.lineJoin = 'round';
		ctx.strokeStyle = stroke;
		ctx.stroke();
	});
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

/**
 * Qual ícone cada ocorrência usa: **família do tipo** × **gravidade**.
 *
 * Dois canais independentes — a FORMA diz o que houve (polícia, confronto,
 * roubo, bala perdida, outros) e a COR diz quão grave. A legenda vira duas
 * legendas pequenas (5 formas + 3 cores), não 15 entradas.
 *
 * `match` sobre a propriedade `family`, e não `case` encadeado: `case` avalia
 * ramo a ramo, `match` vira lookup. Com 5 famílias a diferença é pequena, mas é
 * o hábito certo — e a família já vem calculada no GeoJSON, então aqui não há
 * classificação em tempo de render.
 */
export function familyIconExpression(): unknown[] {
	const branches = FAMILIES.flatMap((family) => [
		family,
		[
			'case',
			['>', ['get', 'fatalities'], 0],
			ICON_ID(family, 'fatal'),
			['>', ['get', 'injuries'], 0],
			ICON_ID(family, 'injury'),
			ICON_ID(family, 'none')
		]
	]);
	return ['match', ['get', 'family'], ...branches, ICON_ID('outros', 'none')];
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
					// Classificada AQUI, uma vez, e não numa expressão de paint: o
					// MapLibre reavalia expressão por feature a cada frame.
					family: familyOf(incident.type),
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
/**
 * Rótulos dos bairros com mais ocorrências, para o mapa **afirmar** o achado.
 *
 * É o mesmo movimento do lede, em cartografia: em vez de exigir que o leitor
 * compare bolhas e conclua sozinho, o mapa escreve "Complexo do Alemão · 14"
 * sobre o ponto quente. É o que separa um gráfico de um instrumento editorial.
 *
 * Só os `top` primeiros: anotar tudo vira ruído e some com o basemap. A posição
 * vem do centroide das ocorrências carregadas, que é aproximado de propósito —
 * "bom o bastante para rotular", não geodésico.
 */
export function toAnnotationsGeoJSON(
	rows: readonly { neighborhood: string; incidents: number }[],
	centroids: readonly { neighborhood: string; center: [number, number] }[],
	top = 3
) {
	const key = (name: string) =>
		name
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.trim()
			.toLowerCase();
	const byName = new Map(centroids.map((c) => [key(c.neighborhood), c.center]));

	const features = [...rows]
		.sort((a, b) => b.incidents - a.incidents)
		.reduce<{ type: 'Feature'; properties: Record<string, unknown>; geometry: unknown }[]>(
			(acc, row) => {
				if (acc.length >= top) return acc;
				const center = byName.get(key(row.neighborhood));
				// Bairro sem centroide (não veio nenhuma ocorrência dele no fetch
				// capado) simplesmente não é anotado — inventar posição seria pior.
				if (!center) return acc;
				acc.push({
					type: 'Feature',
					properties: {
						label: `${row.neighborhood} · ${row.incidents}`
					},
					geometry: { type: 'Point', coordinates: center }
				});
				return acc;
			},
			[]
		);

	return { type: 'FeatureCollection' as const, features };
}

/** As células de diferença como GeoJSON — `bucket` e `delta` viram propriedade. */
export function toDiffGeoJSON(cells: readonly CellDelta[]) {
	return {
		type: 'FeatureCollection' as const,
		features: cells.map((cell) => ({
			type: 'Feature' as const,
			properties: {
				bucket: cell.bucket,
				delta: cell.delta,
				before: cell.before,
				after: cell.after
			},
			geometry: { type: 'Point' as const, coordinates: [cell.lng, cell.lat] }
		}))
	};
}

export function toHeatGeoJSON(incidents: readonly Incident[]) {
	return {
		type: 'FeatureCollection' as const,
		features: incidents
			.filter((i) => Number.isFinite(i.longitude) && Number.isFinite(i.latitude))
			.map((i) => ({
				type: 'Feature' as const,
				// A longitude vira PROPRIEDADE porque é assim que a cortina corta:
				// o divisor é um meridiano, e o filtro compara `lng` com ele. Uma
				// expressão de filtro não alcança a geometria da feature.
				properties: { lng: i.longitude },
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
	pontos: [LAYER_CLUSTERS, LAYER_CLUSTER_COUNT, LAYER_POINTS, LAYER_ANNOTATIONS, LAYER_HIGHLIGHT],
	heatmap: [LAYER_HEATMAP, LAYER_ANNOTATIONS],
	coropletico: [LAYER_HOODS_FILL, LAYER_HOODS_LINE, LAYER_HOODS_LINE_NODATA],
	comparar: [LAYER_DIFF, LAYER_CURTAIN_A, LAYER_CURTAIN_B]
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
			// Destaque da ocorrência que veio da tabela: um anel no acento, por
			// cima das marcas. Anel e não troca de cor — trocar a cor da marca
			// mentiria sobre a gravidade dela, que é o que a cor significa.
			id: LAYER_HIGHLIGHT,
			type: 'circle',
			source: SOURCE_POINTS,
			// Nada casa com id vazio: a camada nasce sem nenhum ponto aceso.
			filter: ['==', ['get', 'id'], ''],
			layout: hidden,
			paint: {
				'circle-radius': 15,
				'circle-color': 'rgba(0,0,0,0)',
				'circle-stroke-width': 2.5,
				'circle-stroke-color': ACCENT[theme]
			}
		},
		{
			// Anotação editorial: os bairros de topo, nomeados sobre o mapa.
			// Entra DEPOIS das marcas para o rótulo não ficar por baixo delas.
			id: LAYER_ANNOTATIONS,
			type: 'symbol',
			source: SOURCE_ANNOTATIONS,
			layout: {
				...hidden,
				'text-field': ['get', 'label'],
				'text-size': 12,
				'text-offset': [0, -1.6],
				'text-anchor': 'bottom',
				'text-allow-overlap': false,
				'text-padding': 6,
				'text-font': ['Noto Sans Bold']
			},
			paint: {
				'text-color': INK[theme],
				'text-halo-color': SURFACE[theme],
				'text-halo-width': 2
			}
		},
		{
			// --- Cortina: o campo de calor de cada período, lado a lado ----------
			//
			// Um mapa só, cortado por MERIDIANO. Em Web Mercator um meridiano é uma
			// linha vertical na tela, então a posição do divisor vira longitude e as
			// duas camadas são filtradas por ela — sem a segunda instância de mapa
			// (e o segundo contexto WebGL) que a implementação clássica exige.
			//
			// A rampa é a MESMA nos dois lados: são a mesma medida em dois recortes
			// de tempo, e cores diferentes por lado trocariam comparação de
			// intensidade por comparação de matiz. Quem separa os lados é o divisor
			// e o rótulo com as datas.
			id: LAYER_CURTAIN_A,
			type: 'heatmap',
			source: SOURCE_HEAT_A,
			filter: ['<', ['get', 'lng'], 180],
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
			id: LAYER_CURTAIN_B,
			type: 'heatmap',
			source: SOURCE_HEAT_B,
			filter: ['>=', ['get', 'lng'], -180],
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
			// --- Mapa de diferença entre períodos (ADR-018) ----------------------
			//
			// Cada célula da grade vira um círculo: a COR diz a direção e a
			// intensidade da mudança (rampa divergente, azul→cinza→vermelho), e o
			// RAIO diz o tamanho absoluto do movimento. Duas codificações da mesma
			// grandeza de propósito — cor sozinha some numa célula pequena, raio
			// sozinho não diz para que lado foi.
			//
			// Substituiu a cortina arrastável: aquela mostrava um período de cada
			// lado do divisor e obrigava o leitor a comparar de memória. Esta diz
			// onde piorou e onde melhorou, direto.
			id: LAYER_DIFF,
			type: 'circle',
			source: SOURCE_DIFF,
			// Célula estável não é desenhada: um mapa coberto de cinza esconde as
			// poucas células que de fato mudaram.
			filter: ['!=', ['get', 'bucket'], 0],
			layout: hidden,
			paint: {
				'circle-color': [
					'match',
					['get', 'bucket'],
					-2,
					DIVERGING[theme][0],
					-1,
					DIVERGING[theme][1],
					1,
					DIVERGING[theme][3],
					2,
					DIVERGING[theme][4],
					DIVERGING[theme][2]
				],
				// Piso de 7 px: com recortes curtos o delta é 1, e um círculo de 4 px
				// some no basemap. O raio ainda cresce com o movimento, mas a marca
				// mínima tem que ser visível — senão o mapa mente por omissão.
				'circle-radius': [
					'interpolate',
					['linear'],
					['abs', ['get', 'delta']],
					1,
					7,
					10,
					18
				],
				'circle-opacity': 0.85,
				'circle-stroke-width': 1,
				'circle-stroke-color': SURFACE[theme]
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
			// Agrupamento = HEXÁGONO; ocorrência individual = QUADRADO (ADR-014).
			// Hexágono é a forma canônica de agregação espacial, então a marca já diz
			// "balde de várias" antes de qualquer legenda — e contra o quadrado ela
			// se separa num relance, o que dois círculos não davam.
			type: 'symbol',
			source: SOURCE_POINTS,
			filter: ['has', 'point_count'],
			layout: {
				...hidden,
				'icon-image': clusterIcon(),
				'icon-allow-overlap': true,
				'icon-ignore-placement': true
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
				'text-allow-overlap': true,
				'text-ignore-placement': true,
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
				'icon-image': familyIconExpression(),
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
