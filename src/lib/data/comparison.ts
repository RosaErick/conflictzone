import type { DensityFeature } from '$lib/data/api-types';
import { MIN_DATE, getMaxDate } from '$lib/data/filters';

/**
 * Comparação entre dois períodos, célula a célula.
 *
 * ## Por que mapa de DIFERENÇA e não cortina
 *
 * A cortina (divisor arrastável) mostrava o período A de um lado e o B do
 * outro. Funcionava, mas obrigava o leitor a comparar **de memória**: para saber
 * o que mudou num bairro era preciso arrastar a linha por cima dele e lembrar o
 * que se viu um segundo antes. Isso não é comparação, é teste de memória — e
 * era o motivo de a feature "funcionar" e mesmo assim não comunicar.
 *
 * O mapa de diferença responde a pergunta direto: **onde piorou, onde melhorou,
 * onde ficou igual**. É o mesmo movimento do lede — afirmar em vez de exigir
 * dedução.
 *
 * ## Por que a grade serve aqui (e não servia no heatmap)
 *
 * Alimentar um `heatmap` com a grade agregada produzia um reticulado, porque a
 * camada já faz a própria estimativa de densidade e o dado saía binado duas
 * vezes. Aqui a grade **é** a unidade de análise: a diferença só existe entre
 * baldes comparáveis, e a mesma célula nos dois períodos é exatamente isso. O
 * reticulado deixa de ser artefato e passa a ser a estrutura.
 *
 * Os dois períodos têm que ser pedidos com o **mesmo `cell`**, senão as células
 * não casam e a comparação é lixo.
 */

export interface CellDelta {
	lng: number;
	lat: number;
	/** Contagem no período A (o "antes"). */
	before: number;
	/** Contagem no período B (o "depois"). */
	after: number;
	/** `after - before`. Positivo = piorou. */
	delta: number;
	/**
	 * Balde divergente, de -2 (caiu muito) a +2 (subiu muito), 0 = estável.
	 * É o índice na rampa divergente de 5 degraus.
	 */
	bucket: -2 | -1 | 0 | 1 | 2;
}

export interface ComparisonSummary {
	before: number;
	after: number;
	delta: number;
	/** Variação percentual, ou `null` quando o "antes" é zero. */
	percent: number | null;
	/** Quantas células pioraram, melhoraram e ficaram estáveis. */
	worse: number;
	better: number;
	stable: number;
}

/** Chave de célula. As duas grades vêm do mesmo `cell`, então os centros batem. */
const cellKey = (lng: number, lat: number) => `${lng.toFixed(5)},${lat.toFixed(5)}`;

function readCell(feature: DensityFeature): { lng: number; lat: number; count: number } | null {
	const geometry = (feature as { geometry?: { coordinates?: unknown } }).geometry;
	const coords = geometry?.coordinates;
	if (!Array.isArray(coords) || coords.length < 2) return null;
	const [lng, lat] = coords as [number, number];
	if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
	const raw = (feature as { properties?: { count?: unknown } }).properties?.count;
	const count = Number(raw);
	return { lng, lat, count: Number.isFinite(count) ? count : 0 };
}

/**
 * Classifica um delta num dos cinco baldes.
 *
 * `stableBand` é a faixa em torno do zero que conta como "estável". Existe
 * porque uma célula que foi de 1 para 2 ocorrências não é uma piora que mereça
 * cor forte — é ruído com aparência de tendência, exatamente o que os pisos do
 * lede evitam no texto.
 */
export function bucketFor(delta: number, scale: number, stableBand = 1): CellDelta['bucket'] {
	if (Math.abs(delta) <= stableBand) return 0;
	const strong = Math.abs(delta) > Math.max(stableBand, scale / 2);
	if (delta > 0) return strong ? 2 : 1;
	return strong ? -2 : -1;
}

/**
 * Junta duas grades de densidade e devolve a diferença por célula.
 *
 * Célula presente só num dos períodos conta como zero no outro — é informação,
 * não ausência: apareceu ocorrência onde não havia, ou parou de haver.
 */
export function compareGrids(
	before: readonly DensityFeature[] | undefined,
	after: readonly DensityFeature[] | undefined,
	stableBand = 1
): CellDelta[] {
	const cells = new Map<string, { lng: number; lat: number; before: number; after: number }>();

	for (const feature of before ?? []) {
		const cell = readCell(feature);
		if (!cell) continue;
		cells.set(cellKey(cell.lng, cell.lat), {
			lng: cell.lng,
			lat: cell.lat,
			before: cell.count,
			after: 0
		});
	}

	for (const feature of after ?? []) {
		const cell = readCell(feature);
		if (!cell) continue;
		const key = cellKey(cell.lng, cell.lat);
		const existing = cells.get(key);
		if (existing) existing.after = cell.count;
		else cells.set(key, { lng: cell.lng, lat: cell.lat, before: 0, after: cell.count });
	}

	const rows = [...cells.values()].map((cell) => ({
		...cell,
		delta: cell.after - cell.before
	}));

	// A escala vem do maior movimento observado: o mais forte da rampa tem que
	// significar "o maior salto DESTE recorte", não um número absoluto que muda
	// de sentido conforme o período escolhido.
	const scale = rows.reduce((top, row) => Math.max(top, Math.abs(row.delta)), 0);

	// A faixa de "estável" acompanha a escala. Fixa em 1 ela funcionava para
	// recortes longos e **apagava o mapa inteiro** nos curtos: num par de 30
	// dias os deltas são 0 ou ±1, e tudo virava estável — sobravam meia dúzia de
	// células e a tela lia como vazia. Quando o maior movimento do recorte é
	// pequeno, qualquer movimento É o sinal.
	const band = scale >= 3 ? stableBand : 0;

	return rows.map((row) => ({ ...row, bucket: bucketFor(row.delta, scale, band) }));
}

/** O resumo em números — é o que permite o mapa dizer o que aconteceu. */
export function summarize(cells: readonly CellDelta[]): ComparisonSummary {
	let before = 0;
	let after = 0;
	let worse = 0;
	let better = 0;
	let stable = 0;

	for (const cell of cells) {
		before += cell.before;
		after += cell.after;
		if (cell.bucket > 0) worse++;
		else if (cell.bucket < 0) better++;
		else stable++;
	}

	const delta = after - before;
	// Divisão por zero não vira variação — mesma regra do lede (AC-10).
	const percent = before > 0 ? Math.round((delta / before) * 100) : null;

	return { before, after, delta, percent, worse, better, stable };
}


// --- Períodos: saneamento e avisos ----------------------------------------

export interface Period {
	initialdate: string;
	finaldate: string;
}

export type ComparisonWarning =
	| { kind: 'duracao'; daysBefore: number; daysAfter: number }
	| { kind: 'sobreposicao' }
	| { kind: 'identicos' };

const DAY = 86_400_000;
const toDate = (iso: string) => new Date(`${iso}T00:00:00`);
const toIso = (d: Date) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Dias inclusivos entre as duas pontas. */
export function periodDays(period: Period): number {
	const start = toDate(period.initialdate);
	const end = toDate(period.finaldate);
	if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
	return Math.round((end.getTime() - start.getTime()) / DAY) + 1;
}

/**
 * Sane um período: ordena as pontas invertidas e prende ao chão e ao teto do
 * dataset.
 *
 * O resto do app já faz isso no seletor principal (`dateRange.ts`); a
 * comparação usava `<input type="date">` cru e aceitava 1998 ou o ano que vem
 * sem reclamar — o que produz uma comparação contra o vazio com cara de
 * resultado.
 */
export function normalizePeriod(period: Period | null): Period | null {
	if (!period?.initialdate || !period?.finaldate) return null;
	let start = toDate(period.initialdate);
	let end = toDate(period.finaldate);
	if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

	// Pontas invertidas são erro de digitação, não intenção: troca em vez de
	// devolver um intervalo negativo.
	if (start > end) [start, end] = [end, start];

	const floor = MIN_DATE;
	const ceiling = getMaxDate();
	if (start < floor) start = floor;
	if (end > ceiling) end = ceiling;
	if (start > end) return null;

	return { initialdate: toIso(start), finaldate: toIso(end) };
}

/**
 * Avisos editoriais sobre o par escolhido.
 *
 * Não bloqueiam nada — o leitor pode comparar o que quiser. Mas comparar 30
 * dias contra 365 e ler "80% a menos" é uma conclusão errada com aparência de
 * dado, e o app não pode ficar calado sobre isso. Mesma disciplina dos pisos do
 * lede: quando o número engana, diga.
 */
export function comparisonWarnings(a: Period | null, b: Period | null): ComparisonWarning[] {
	if (!a || !b) return [];
	const out: ComparisonWarning[] = [];

	if (a.initialdate === b.initialdate && a.finaldate === b.finaldate) {
		return [{ kind: 'identicos' }];
	}

	const daysBefore = periodDays(a);
	const daysAfter = periodDays(b);
	// 20% de folga: meses têm 28 a 31 dias e ninguém quer um aviso por isso.
	const ratio = Math.max(daysBefore, daysAfter) / Math.max(1, Math.min(daysBefore, daysAfter));
	if (ratio > 1.2) out.push({ kind: 'duracao', daysBefore, daysAfter });

	const aStart = toDate(a.initialdate).getTime();
	const aEnd = toDate(a.finaldate).getTime();
	const bStart = toDate(b.initialdate).getTime();
	const bEnd = toDate(b.finaldate).getTime();
	if (aStart <= bEnd && bStart <= aEnd) out.push({ kind: 'sobreposicao' });

	return out;
}
