/**
 * Observable Plot: montagem no DOM + os defaults de tema das figuras.
 *
 * Duas coisas moram aqui, e só aqui:
 *
 * 1. **A montagem.** Plot é agnóstico de framework — ele devolve um nó e alguém
 *    insere. Em Svelte 5 isso é um *attachment* (`{@attach ...}`), não um
 *    componente wrapper: a função roda quando o elemento entra no DOM e o que
 *    ela devolve é o teardown. Como o attachment roda dentro de um efeito, ler
 *    estado reativo dentro dele (os dados, o tema) faz o plot ser destruído e
 *    recriado sozinho — que é exatamente o que se quer, porque Plot não
 *    atualiza um gráfico existente, ele cria outro.
 *
 * 2. **Os defaults de tema.** Cor de eixo, de grade e fonte saem daqui, nunca
 *    literais espalhados por figura — foi assim que os gráficos do app anterior
 *    divergiram entre si e do mapa.
 *
 * ⚠️ **Plot não lê CSS var de forma confiável.** Valor de marca (`stroke`,
 * `fill`) passa pelo `isColor` do Plot; `var(--x)` não é reconhecido como cor e
 * vira nome de campo de dado. Por isso tudo aqui é valor absoluto vindo de
 * `viz/colors.ts`, e a troca de tema **recria** o plot (mesma restrição do
 * MapLibre — ver o cabeçalho de `viz/colors.ts`).
 *
 * Módulo puro no que interessa: os construtores de opções não tocam no DOM e
 * são o seam testável das figuras. Só `plotAttach` fala com o documento.
 */
import * as Plot from '@observablehq/plot';
import type { Attachment } from 'svelte/attachments';
import { ACCENT, SERIES, SINGLE, SURFACE, type Mode } from '$lib/viz/colors';
import type { TrendPoint } from '$lib/data/timeseries';

// --- Tokens espelhados de app.css ----------------------------------------
// Mesma razão (e mesmo precedente) de `SURFACE` em viz/colors.ts: quem desenha
// fora do CSS precisa do valor absoluto. Fonte da verdade continua sendo o
// `@theme` de src/app.css — mudou lá, muda aqui.
const INK = { light: '#16150f', dark: '#f7f7f4' } as const;
const INK_MUTED = { light: '#57564e', dark: '#a8a69c' } as const;
const INK_FAINT = { light: '#85837a', dark: '#75736a' } as const;
const RULE = { light: '#e0dfd8', dark: '#33322e' } as const;

/** Figura é mono e tabular (docs/design-system.md). */
export const FIGURE_FONT = "'IBM Plex Mono', ui-monospace, monospace";

export interface PlotTheme {
	ink: string;
	muted: string;
	faint: string;
	rule: string;
	surface: string;
	/** Cor de série única — tipos, bairros. */
	single: string;
	/** Seleção corrente. Um trabalho só. */
	accent: string;
	/** Três slots, atribuídos pela entidade e nunca pelo rank (ADR-004). */
	series: readonly string[];
}

export function plotTheme(mode: Mode = 'light'): PlotTheme {
	return {
		ink: INK[mode],
		muted: INK_MUTED[mode],
		faint: INK_FAINT[mode],
		rule: RULE[mode],
		surface: SURFACE[mode],
		single: SINGLE[mode],
		accent: ACCENT[mode],
		series: SERIES[mode]
	};
}

/** Estilo comum a toda figura: fundo transparente, texto de eixo mono e fraco. */
export function plotStyle(mode: Mode = 'light') {
	const theme = plotTheme(mode);
	return {
		background: 'transparent',
		color: theme.faint,
		fontFamily: FIGURE_FONT,
		fontSize: '11px',
		// Sem transição: o tooltip do Plot não anima (prefers-reduced-motion).
		overflow: 'visible'
	};
}

const nf = new Intl.NumberFormat('pt-BR');

/** Formatação de número de figura — pt-BR, tabular por CSS (.figure). */
export function formatCount(value: number): string {
	return nf.format(value);
}

/** Plural PT-BR de "ocorrência", usado nos tooltips. */
export function pluralOccurrences(count: number): string {
	return count === 1 ? 'ocorrência' : 'ocorrências';
}

/**
 * Teto "redondo" para o domínio y: 1, 2, 5 × 10ⁿ acima do máximo. Sem isso o
 * eixo de um painel de fatalidades ganha ticks quebrados (0, 3.7, 7.4).
 */
export function niceCeil(value: number): number {
	if (!Number.isFinite(value) || value <= 0) return 1;
	const magnitude = 10 ** Math.floor(Math.log10(value));
	const normalized = value / magnitude;
	const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
	return step * magnitude;
}

// --- Montagem -------------------------------------------------------------

const FALLBACK_WIDTH = 640;

/**
 * Attachment que desenha um plot dentro do elemento.
 *
 * `build` recebe a largura medida do container (Plot não é responsivo sozinho:
 * sem `width` ele assume 640px) e devolve as opções — ou `null` para não
 * desenhar nada. Ler estado reativo dentro de `build` é o que faz o plot ser
 * recriado quando os dados ou o tema mudam.
 *
 * `onSelect` existe para as figuras em que a marca é clicável: o transform
 * `pointer` do Plot publica o dado sob o ponteiro em `figure.value`, então o
 * clique lê de lá. Figuras sem interação simplesmente não passam o callback.
 */
export function plotAttach<T = unknown>(
	build: (width: number) => Plot.PlotOptions | null,
	onSelect?: (datum: T) => void
): Attachment<HTMLElement> {
	return (node) => {
		let figure: (HTMLElement & { value?: T }) | null = null;

		const click = () => {
			const value = figure?.value;
			if (value != null && onSelect) onSelect(value);
		};

		const draw = () => {
			const width = Math.round(node.clientWidth) || FALLBACK_WIDTH;
			const options = build(width);

			figure?.removeEventListener('click', click);
			figure?.remove();
			figure = null;

			if (!options) {
				node.replaceChildren();
				return;
			}

			figure = Plot.plot(options) as HTMLElement & { value?: T };
			if (onSelect) figure.addEventListener('click', click);
			node.replaceChildren(figure);
		};

		draw();

		// Plot desenha num tamanho fixo; sem isto a figura não acompanha o resize
		// da janela. Só redesenha quando a largura de fato muda (o observer também
		// dispara por mudança de altura, que aqui é constante por contrato).
		let lastWidth = Math.round(node.clientWidth);
		const observer =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(() => {
						const width = Math.round(node.clientWidth);
						if (width === lastWidth) return;
						lastWidth = width;
						draw();
					});
		observer?.observe(node);

		return () => {
			observer?.disconnect();
			figure?.removeEventListener('click', click);
			figure?.remove();
			figure = null;
			node.replaceChildren();
		};
	};
}

// --- Tendência: small multiples ------------------------------------------
//
// A decisão de forma da spec 04-figures: três painéis de série única, escalas y
// independentes, eixo x compartilhado. NÃO é um gráfico de três linhas — em um
// eixo só, fatalidades (dezenas) vira uma linha achatada rente ao zero embaixo
// de incidentes (centenas). Eixo duplo é pior. Ver spec.md.
//
// Como cada painel é série única, nenhum precisa de legenda (AC-3): o título do
// painel É o rótulo da medida. Isso também resolve o WARN de contraste do slot
// 3 (#1baf7a), que exige rótulo direto (docs/design-system.md).

export type TrendMeasure = 'incidents' | 'fatalities' | 'injuries';

export const TREND_MEASURES: { key: TrendMeasure; title: string; noun: string }[] = [
	{ key: 'incidents', title: 'Ocorrências', noun: 'ocorrências' },
	{ key: 'fatalities', title: 'Mortos', noun: 'mortos' },
	{ key: 'injuries', title: 'Feridos', noun: 'feridos' }
];

export interface TrendDatum {
	/** Chave ordenável do bucket ("2024-05-13") — o domínio x. */
	key: string;
	/** Rótulo humano do bucket ("13/05"). */
	label: string;
	value: number;
}

export interface TrendPanel {
	measure: TrendMeasure;
	title: string;
	noun: string;
	/** Slot categórico da medida — atribuído pela medida, nunca pelo rank. */
	color: string;
	data: TrendDatum[];
	max: number;
	total: number;
}

/**
 * Converte a série do backend nos três painéis. Cada painel carrega só a sua
 * medida — é isso que garante série única por figura.
 */
export function trendPanels(points: TrendPoint[], mode: Mode = 'light'): TrendPanel[] {
	const theme = plotTheme(mode);

	return TREND_MEASURES.map((measure, slot) => {
		const data = points.map((point) => ({
			key: point.key,
			label: point.label,
			value: point[measure.key]
		}));

		return {
			measure: measure.key,
			title: measure.title,
			noun: measure.noun,
			color: theme.series[slot],
			data,
			max: data.reduce((max, d) => Math.max(max, d.value), 0),
			total: data.reduce((sum, d) => sum + d.value, 0)
		};
	});
}

/** Altura de um painel da tendência, sem o eixo x. Constante — AC-11. */
export const TREND_PANEL_HEIGHT = 86;
/** Altura extra do painel de baixo, o único que desenha o eixo x. */
export const TREND_AXIS_HEIGHT = 20;
/** Mesma margem esquerda nos três: é o que alinha os eixos y opticamente. */
export const TREND_MARGIN_LEFT = 42;

/** Altura total ocupada pelos três painéis empilhados. */
export function trendHeight(): number {
	return TREND_PANEL_HEIGHT * TREND_MEASURES.length + TREND_AXIS_HEIGHT;
}

/** No máximo ~7 rótulos no eixo x, distribuídos, para não virar borrão. */
function visibleTicks(keys: string[], limit = 7): Set<string> {
	if (keys.length <= limit) return new Set(keys);
	const step = Math.ceil(keys.length / limit);
	return new Set(keys.filter((_, i) => i % step === 0));
}

export interface TrendPanelOptions {
	mode?: Mode;
	width: number;
	/** Só o painel de baixo desenha o eixo x; os de cima herdam visualmente. */
	showAxis?: boolean;
}

/**
 * Opções do Plot para um painel da tendência.
 *
 * Escala y **própria** (domínio [0, teto redondo da medida]) e escala x
 * **compartilhada** (o domínio é a lista de buckets, idêntica nos três) — AC-1.
 * Uma escala y só, nunca duas — AC-2. Sem escala de cor, logo sem legenda —
 * AC-3.
 */
export function trendPanelOptions(
	panel: TrendPanel,
	{ mode = 'light', width, showAxis = false }: TrendPanelOptions
): Plot.PlotOptions {
	const theme = plotTheme(mode);
	const keys = panel.data.map((d) => d.key);
	const labels = new Map(panel.data.map((d) => [d.key, d.label]));
	const ticks = visibleTicks(keys);

	return {
		width,
		height: TREND_PANEL_HEIGHT + (showAxis ? TREND_AXIS_HEIGHT : 0),
		marginLeft: TREND_MARGIN_LEFT,
		marginRight: 10,
		marginTop: 8,
		marginBottom: showAxis ? TREND_AXIS_HEIGHT + 4 : 6,
		style: plotStyle(mode),
		x: {
			type: 'point',
			domain: keys,
			label: null,
			axis: showAxis ? 'bottom' : null,
			tickSize: 0,
			tickFormat: (key: string) => (ticks.has(key) ? (labels.get(key) ?? key) : '')
		},
		y: {
			domain: [0, niceCeil(panel.max)],
			label: null,
			grid: true,
			ticks: 3,
			tickSize: 0,
			tickFormat: (value: number) => formatCount(value)
		},
		marks: [
			Plot.ruleY([0], { stroke: theme.rule }),
			Plot.lineY(panel.data, {
				x: 'key',
				y: 'value',
				stroke: panel.color,
				strokeWidth: 1.5
			}),
			// AC-9: camada de hover com valor e rótulo da marca.
			Plot.tip(
				panel.data,
				Plot.pointerX({
					x: 'key',
					y: 'value',
					stroke: theme.rule,
					fill: theme.surface,
					title: (d: TrendDatum) => `${d.label}\n${formatCount(d.value)} ${panel.noun}`,
					format: { x: null, y: null }
				})
			)
		]
	};
}

// --- Barras horizontais: série única --------------------------------------

export interface BarRow {
	label: string;
	value: number;
	/** Contexto do tooltip (ex.: mortos no bairro). */
	detail?: string;
}

/** Altura de uma linha de barra. Fixa: a altura da figura não pode variar. */
export const BAR_ROW_HEIGHT = 26;

/** Altura da figura de barras para um número **fixo** de linhas (AC-11). */
export function barsHeight(rows: number): number {
	return rows * BAR_ROW_HEIGHT + 30;
}

export interface BarOptions {
	mode?: Mode;
	width: number;
	/** Substantivo da medida, para o tooltip ("ocorrências"). */
	noun?: string;
}

/**
 * Barras horizontais de série única.
 *
 * **A cor é uma constante** — a mesma para todas as barras, vinda de `SINGLE`.
 * Não é uma escala de cor por categoria e muito menos por posição: remover o
 * primeiro colocado não pode repintar quem sobrou (AC-4). Também não há legenda,
 * porque não há o que legendar (AC-3): a barra é rotulada no eixo y e o valor
 * aparece na ponta.
 */
export function barOptions(
	data: BarRow[],
	{ mode = 'light', width, noun = 'ocorrências' }: BarOptions
): Plot.PlotOptions {
	const theme = plotTheme(mode);

	return {
		width,
		// Altura pelo número de linhas que vieram, não pelo teto: quem reserva a
		// altura máxima (AC-11) é o container. Se o plot esticasse para o teto, uma
		// figura com três bairros viraria três tarjas gordas.
		height: barsHeight(data.length),
		marginLeft: 130,
		marginRight: 46,
		marginTop: 4,
		marginBottom: 24,
		style: plotStyle(mode),
		x: {
			label: null,
			grid: true,
			ticks: 4,
			tickSize: 0,
			tickFormat: (value: number) => formatCount(value)
		},
		y: {
			label: null,
			domain: data.map((d) => d.label),
			tickSize: 0
		},
		marks: [
			Plot.barX(data, {
				x: 'value',
				y: 'label',
				fill: theme.single,
				insetTop: 3,
				insetBottom: 3
			}),
			// Rótulo direto na ponta da barra: o número não depende de ler o eixo.
			Plot.text(data, {
				x: 'value',
				y: 'label',
				text: (d: BarRow) => formatCount(d.value),
				textAnchor: 'start',
				dx: 6,
				fill: theme.muted
			}),
			Plot.ruleX([0], { stroke: theme.rule }),
			// AC-9.
			Plot.tip(
				data,
				Plot.pointerY({
					x: 'value',
					y: 'label',
					stroke: theme.rule,
					fill: theme.surface,
					title: (d: BarRow) =>
						`${d.label}\n${formatCount(d.value)} ${noun}${d.detail ? `\n${d.detail}` : ''}`,
					format: { x: null, y: null }
				})
			)
		]
	};
}
