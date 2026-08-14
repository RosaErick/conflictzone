/**
 * Os ícones da ocorrência individual no mapa: **uma silhueta por família de
 * tipo, pintada na cor da gravidade**.
 *
 * ## Dois canais, não um
 *
 * - **FORMA** diz *o que houve* — escudo, X, seta, faísca, círculo
 *   (`lib/data/occurrenceFamily.ts`).
 * - **COR** diz *quão grave* — vermelho/âmbar/ciano (`SEVERITY`).
 *
 * Os dois canais são independentes de propósito. Forma sobrevive ao daltonismo,
 * ao zoom e à impressão em preto e branco; cor sozinha não sobrevive a nenhum
 * dos três (ADR-014 já usava esse mesmo argumento para separar agrupamento de
 * ocorrência). Aqui o que a forma carrega deixa de ser "individual vs.
 * agrupado" e passa a ser a natureza do fato.
 *
 * ## Por que geométrico e não pictograma
 *
 * A marca é desenhada a ~16–22 px na tela. Nesse tamanho, detalhe fino some e
 * dois pictogramas quaisquer viram a mesma mancha. Todas as silhuetas aqui são
 * formas cheias de traço grosso, escolhidas por **contorno externo distinto**:
 * é o contorno que o olho resolve primeiro num alvo pequeno.
 *
 * ## Por que imagem crua e não SDF
 *
 * Mesma razão da ADR-014: SDF suaviza a borda e come justamente o canto, que é
 * a informação. Então são 15 imagens pré-coloridas (5 famílias × 3 gravidades),
 * geradas em runtime e registradas por `addImage` — e regeradas na troca de
 * tema, porque `setStyle` limpa o registro.
 *
 * As imagens saem em `ICON_SIZE` px para serem registradas com
 * `{ pixelRatio: 2 }`: o mapa desenha na metade, e a resolução dobrada é o que
 * mantém a diagonal do X e a ponta da seta limpas.
 */
import { SEVERITY, SURFACE, type Mode } from '$lib/viz/colors';
import { FAMILIES, type OccurrenceFamily } from '$lib/data/occurrenceFamily';

/** As três gravidades, na ordem em que a legenda as mostra. */
export const SEVERITIES = ['fatal', 'injury', 'none'] as const;

export type SeverityKey = (typeof SEVERITIES)[number];

/**
 * Lado da imagem gerada, em px. Registrada com `{ pixelRatio: 2 }`, então o
 * mapa desenha 22 px — e é nesse tamanho que as silhuetas foram checadas.
 */
export const ICON_SIZE = 44;

/**
 * Espessura do contorno, em px de imagem (logo, 2 px na tela).
 *
 * O contorno é o que faz a marca existir sobre o basemap: sem ele, um ciano de
 * 22 px se dissolve nas quadras do positron. Grosso de propósito — em alvo
 * pequeno, contorno fino lê como ruído de antialiasing, não como borda.
 */
const BORDER = 4;

export interface IconImage {
	width: number;
	height: number;
	data: Uint8ClampedArray;
}

/** Id estável da imagem de uma família numa gravidade. */
export function ICON_ID(family: OccurrenceFamily, severity: SeverityKey): string {
	return `cz-fam-${family}-${severity}`;
}

/**
 * Desenha uma forma num canvas e devolve a imagem crua para `addImage`.
 *
 * Canvas em vez de rasterizar à mão: dá antialiasing de graça, que é o que
 * mantém a diagonal do X e a ponta da faísca limpas em tamanho pequeno.
 *
 * **Sem canvas, devolve uma imagem transparente do tamanho certo** em vez de
 * explodir. Isso não é defesa contra o navegador — é o que permite que este
 * módulo seja importado e que `familyIcons` seja chamada no runner `node` do
 * Vitest, onde não existe `document`. Ids, contagem e dimensões continuam
 * verificáveis; os pixels, não (ver `icons.test.ts`).
 */
export function shapeIcon(
	size: number,
	draw: (ctx: CanvasRenderingContext2D, s: number) => void
): IconImage {
	const blank = { width: size, height: size, data: new Uint8ClampedArray(size * size * 4) };
	if (typeof document === 'undefined') return blank;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (!ctx) return blank;
	draw(ctx, size);
	const { data } = ctx.getImageData(0, 0, size, size);
	return { width: size, height: size, data };
}

// --- As silhuetas ---------------------------------------------------------
//
// Todas as coordenadas são normalizadas (0–1) e multiplicadas pelo lado da
// imagem, para a forma ser a mesma em qualquer tamanho. Nenhuma passa de 0.94:
// o contorno cavalga a borda do traçado, então sobra a metade dele para não
// encostar no limite da imagem.

type Point = readonly [number, number];

/** Traça um polígono fechado em coordenadas normalizadas. */
function polygon(ctx: CanvasRenderingContext2D, s: number, points: readonly Point[]): void {
	ctx.beginPath();
	points.forEach(([x, y], i) => {
		if (i === 0) ctx.moveTo(x * s, y * s);
		else ctx.lineTo(x * s, y * s);
	});
	ctx.closePath();
}

/** Pinta o traçado corrente: preenchimento na gravidade, contorno na superfície. */
function stamp(ctx: CanvasRenderingContext2D): void {
	ctx.fill();
	ctx.stroke();
}

/**
 * Estrela de `spikes` pontas, começando para cima.
 *
 * Razão interna/externa alta (~0.45) de propósito: ponta fina vira agulha e
 * some no antialiasing quando a marca cai para 16 px.
 */
function starPoints(spikes: number, outer: number, inner: number): Point[] {
	const points: Point[] = [];
	for (let i = 0; i < spikes * 2; i++) {
		const r = i % 2 === 0 ? outer : inner;
		const angle = (Math.PI / spikes) * i - Math.PI / 2;
		points.push([0.5 + r * Math.cos(angle), 0.5 + r * Math.sin(angle)]);
	}
	return points;
}

/** Seta horizontal apontando para a direita — o que foi levado. */
const ARROW: readonly Point[] = [
	[0.28, 0.44],
	[0.66, 0.44],
	[0.66, 0.3],
	[0.94, 0.53],
	[0.66, 0.76],
	[0.66, 0.62],
	[0.28, 0.62]
];

/** X: dois traços cruzados, como uma cruz de braços iguais girada 45°. */
const CROSS: readonly Point[] = (() => {
	const arm = 0.42; // meio-comprimento do braço
	const half = 0.12; // meia-largura do braço
	const plus: Point[] = [
		[half, half],
		[half, arm],
		[-half, arm],
		[-half, half],
		[-arm, half],
		[-arm, -half],
		[-half, -half],
		[-half, -arm],
		[half, -arm],
		[half, -half],
		[arm, -half],
		[arm, half]
	];
	const cos = Math.SQRT1_2;
	return plus.map(([x, y]) => [0.5 + (x * cos - y * cos), 0.5 + (x * cos + y * cos)] as Point);
})();

const SPARK = starPoints(6, 0.42, 0.19);

/**
 * O desenho de cada família. Cada função recebe o contexto já configurado
 * (cor, espessura, junção) e só traça e carimba.
 */
const DRAW: Record<OccurrenceFamily, (ctx: CanvasRenderingContext2D, s: number) => void> = {
	/**
	 * Escudo — ação e operação policial.
	 *
	 * Topo reto e base em ponta: é a única silhueta aqui com eixo vertical
	 * assimétrico, o que a separa de todas as outras já pela orientação.
	 */
	policia: (ctx, s) => {
		ctx.beginPath();
		ctx.moveTo(0.17 * s, 0.15 * s);
		ctx.lineTo(0.83 * s, 0.15 * s);
		ctx.lineTo(0.83 * s, 0.5 * s);
		ctx.quadraticCurveTo(0.83 * s, 0.78 * s, 0.5 * s, 0.92 * s);
		ctx.quadraticCurveTo(0.17 * s, 0.78 * s, 0.17 * s, 0.5 * s);
		ctx.closePath();
		stamp(ctx);
	},

	/** X — disputa, briga, ataque a civis, homicídio. Dois eixos, nenhum vertical. */
	confronto: (ctx, s) => {
		polygon(ctx, s, CROSS);
		stamp(ctx);
	},

	/**
	 * Seta saindo de um retângulo — roubo.
	 *
	 * A seta é desenhada **por cima** da caixa, com o próprio contorno de
	 * superfície separando as duas. Sem sobreposição, a única alternativa seria
	 * um vão de menos de 1 px na tela, que some. Com ela, a marca lê como "algo
	 * saindo dali".
	 */
	roubo: (ctx, s) => {
		polygon(ctx, s, [
			[0.08, 0.26],
			[0.52, 0.26],
			[0.52, 0.88],
			[0.08, 0.88]
		]);
		stamp(ctx);
		polygon(ctx, s, ARROW);
		stamp(ctx);
	},

	/** Faísca de 6 raios — tiros a esmo e disparo acidental. */
	balaPerdida: (ctx, s) => {
		polygon(ctx, s, SPARK);
		stamp(ctx);
	},

	/** Círculo — o balde de sobra, e o que um tipo novo da API recebe. */
	outros: (ctx, s) => {
		ctx.beginPath();
		ctx.arc(0.5 * s, 0.5 * s, 0.38 * s, 0, Math.PI * 2);
		ctx.closePath();
		stamp(ctx);
	}
};

/**
 * A imagem de uma família: preenchida na cor da gravidade, contornada na cor da
 * superfície.
 */
export function familyIcon(
	family: OccurrenceFamily,
	fill: string,
	stroke: string,
	size: number = ICON_SIZE
): IconImage {
	return shapeIcon(size, (ctx, s) => {
		ctx.fillStyle = fill;
		ctx.strokeStyle = stroke;
		// Escala junto com o tamanho para a proporção traço/forma não mudar.
		ctx.lineWidth = BORDER * (s / ICON_SIZE);
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		DRAW[family](ctx, s);
	});
}

/**
 * As 15 imagens do tema (5 famílias × 3 gravidades), prontas para `addImage`.
 *
 * Ordem estável: famílias na ordem de `FAMILIES`, gravidades na ordem de
 * `SEVERITIES`.
 */
export function familyIcons(mode: Mode): readonly (readonly [string, IconImage])[] {
	const severity = SEVERITY[mode];
	const stroke = SURFACE[mode];
	return FAMILIES.flatMap((family) =>
		SEVERITIES.map(
			(key) => [ICON_ID(family, key), familyIcon(family, severity[key], stroke)] as const
		)
	);
}
