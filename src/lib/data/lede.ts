/**
 * O lede computado — a frase que a página afirma antes de qualquer visual.
 *
 * Função pura (sem framework, sem fetch, sem DOM): toda a decisão editorial —
 * o que afirmar e, principalmente, **quando calar** — mora aqui, e por isso é
 * testável sem jsdom. O componente só renderiza as partes que recebeu.
 *
 * Regra de ADR-011: abaixo do piso o lede **não aparece** — não aparece com
 * ressalva. Silêncio, não hedge. Sem linguagem causal, sem adjetivo de
 * intensidade, sem projeção: aritmética e nada mais.
 *
 * Duas formas de silêncio, deliberadamente distintas:
 *   - `null` no lugar do objeto inteiro → não há o que afirmar (AC-7, AC-8);
 *   - `null` num campo → aquela cláusula se cala, o resto continua de pé
 *     (AC-3, AC-4, AC-6, AC-10).
 */
import { differenceInCalendarDays, format, isSameDay, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { percentChange, previousPeriodParams } from '$lib/data/filters';
import type {
	NeighborhoodDataItem,
	StatsQueryParams,
	StatsResponse
} from '$lib/data/api-types';
// Import de tipo apenas: o lede é **consumidor** do DataState, não
// reclassifica nada — e assim `lede.ts` não carrega o client HTTP.
import type { DataStateKind } from '$lib/data/dataState';

// ============================================================================
// Pisos — num lugar só, nomeados e exportados
// ============================================================================
//
// Constantes, não literais espalhados: os testes referenciam elas, e quem
// quiser afrouxar um piso vai ter que fazer isso à vista.

/** Variação só é afirmada com pelo menos isto em **cada** um dos dois períodos. */
export const MIN_INCIDENTS_FOR_TREND = 30;

/** Concentração só é afirmada quando o topo tem pelo menos esta fatia do total. */
export const MIN_TOP_SHARE = 0.05;

/** ...e pelo menos esta contagem absoluta (5% de 40 não é concentração). */
export const MIN_TOP_COUNT = 10;

// ============================================================================
// Tipos
// ============================================================================

export interface Lede {
	/** Sempre presente: a contagem do recorte e o período a que ela se refere. */
	magnitude: { count: number; periodLabel: string };
	/**
	 * Direção contra o período imediatamente anterior de mesma duração.
	 * `percent` é **não negativo** — o sinal vive em `direction`.
	 */
	variation: { percent: number; direction: 'acima' | 'abaixo' } | null;
	/** Bairro do topo, quando ele de fato se destaca. `share` é fração (0.06). */
	concentration: { neighborhood: string; share: number } | null;
	/** AC-9: "nenhuma ocorrência" é um achado, e é dito — não é silêncio. */
	empty: boolean;
}

export interface LedeInput {
	/** Estado do dado corrente, já classificado por `resolveDataState`. */
	state: DataStateKind;
	/** O recorte corrente em params de API — define se há período anterior. */
	params: StatsQueryParams;
	/** `/stats/` do recorte (dataset inteiro, nunca o fetch capado). */
	stats: StatsResponse | null | undefined;
	/** `/stats/` do período imediatamente anterior, quando existe. */
	previousStats?: StatsResponse | null;
	/** `/occurrences/by-neighborhood/` do recorte. */
	byNeighborhood?: readonly NeighborhoodDataItem[] | null;
	/** Referência de "hoje" para o rótulo do período; injetável para teste. */
	now?: Date;
}

// ============================================================================
// Rótulo do período
// ============================================================================

const parseDay = (value: string): Date | null => {
	const parsed = parse(value, 'yyyy-MM-dd', new Date());
	return isNaN(parsed.getTime()) ? null : parsed;
};

const longDate = (date: Date) => format(date, "d 'de' MMMM 'de' yyyy", { locale: ptBR });

/**
 * Frase preposicional que nomeia o período do recorte, em minúsculas (o
 * componente decide a capitalização). "Últimos N dias" só é dito quando o
 * recorte de fato termina hoje — senão o rótulo dá as datas.
 */
export function periodLabel(params: StatsQueryParams, now: Date = new Date()): string {
	const start = params.initialdate ? parseDay(params.initialdate) : null;
	const end = params.finaldate ? parseDay(params.finaldate) : null;

	if (!start && !end) return 'em todo o período';
	if (!start && end) return `até ${longDate(end)}`;
	if (start && !end) return `desde ${longDate(start)}`;
	if (!start || !end) return 'em todo o período'; // inalcançável; agrada o narrowing

	const days = differenceInCalendarDays(end, start) + 1;
	if (days < 1) return `em ${longDate(start)}`;

	if (isSameDay(end, now)) {
		return days === 1 ? 'hoje' : `nos últimos ${days} dias`;
	}
	return days === 1 ? `em ${longDate(start)}` : `entre ${longDate(start)} e ${longDate(end)}`;
}

// ============================================================================
// As cláusulas
// ============================================================================

/**
 * AC-2/AC-3/AC-4/AC-10. Cala quando: não há período anterior comparável, falta
 * o dado do anterior, qualquer um dos dois lados está abaixo do piso de volume,
 * a divisão seria por zero, ou a variação arredonda para 0% (sem direção
 * honesta a afirmar).
 */
function buildVariation(input: LedeInput, count: number): Lede['variation'] {
	// AC-4: período aberto (sem início ou sem fim) não tem anterior comparável.
	if (previousPeriodParams(input.params) === null) return null;

	const previous = input.previousStats?.totalIncidents;
	if (typeof previous !== 'number') return null;

	// AC-3: "alta de 12%" sobre 8→9 é ruído apresentado como achado.
	if (count < MIN_INCIDENTS_FOR_TREND || previous < MIN_INCIDENTS_FOR_TREND) return null;

	// AC-10: divisão por zero não vira variação. Guarda redundante com o piso
	// acima (0 < 30), e é para ser: a aritmética não depende do piso.
	const change = percentChange(count, previous);
	if (change === null || !Number.isFinite(change)) return null;

	const percent = Math.round(Math.abs(change));
	if (percent === 0) return null; // "0% acima" não é direção

	return { percent, direction: change > 0 ? 'acima' : 'abaixo' };
}

/** AC-5/AC-6: nomeia o bairro do topo só quando ele passa dos dois pisos. */
function buildConcentration(input: LedeInput, count: number): Lede['concentration'] {
	const rows = input.byNeighborhood;
	if (!rows || rows.length === 0 || count <= 0) return null;

	let top: NeighborhoodDataItem | null = null;
	for (const row of rows) {
		// Não dá para nomear um lugar sem nome.
		if (!row.neighborhood || row.neighborhood.trim() === '') continue;
		if (!top || row.incidents > top.incidents) top = row;
	}
	if (!top) return null;

	if (top.incidents < MIN_TOP_COUNT) return null;

	const share = top.incidents / count;
	if (!Number.isFinite(share) || share < MIN_TOP_SHARE) return null;

	return { neighborhood: top.neighborhood, share };
}

// ============================================================================
// O lede
// ============================================================================

/**
 * Monta as partes do lede, ou devolve `null` quando não há o que afirmar.
 *
 * Devolve **partes**, não string montada: o componente decide a ênfase
 * tipográfica e a gramática (singular/plural), o que uma string pronta
 * impediria.
 */
export function buildLede(input: LedeInput): Lede | null {
	// AC-7 (503 de obsolescência) e AC-8 (erro): "não sabemos" não é achado.
	if (input.state === 'stale' || input.state === 'error') return null;
	// Idem enquanto carrega — ainda não há recorte resolvido para afirmar.
	if (input.state === 'loading') return null;

	const label = periodLabel(input.params, input.now);

	// AC-9: 200 sem linhas é um achado, e é dito.
	if (input.state === 'empty' || !input.stats) {
		return {
			magnitude: { count: 0, periodLabel: label },
			variation: null,
			concentration: null,
			empty: true
		};
	}

	const count = input.stats.totalIncidents;
	if (count <= 0) {
		// `ready` com total zerado é o mesmo achado do AC-9.
		return {
			magnitude: { count: 0, periodLabel: label },
			variation: null,
			concentration: null,
			empty: true
		};
	}

	return {
		magnitude: { count, periodLabel: label },
		variation: buildVariation(input, count),
		concentration: buildConcentration(input, count),
		empty: false
	};
}
