/**
 * As queries da camada 2 (as figuras).
 *
 * Camada: `lib/api/*` (I/O puro) → **este arquivo** (svelte-query) → figuras.
 * Nada aqui agrega: as agregações já existem e já são testadas em `lib/data/*`.
 *
 * Duas fontes, de propósito:
 *
 * - **Dataset inteiro do recorte** — `/timeseries/`, `/by-neighborhood/`,
 *   `/by-type/`. É o que a figura deve mostrar, e bate com o lede.
 * - **Fetch capado (`take=2000`)** — `/occurrences/`. Só a hora × dia depende
 *   dele, porque não existe endpoint que agregue por hora. A figura declara
 *   isso na cara do leitor (spec 04-figures AC-7).
 *
 * O fallback client-side de bairro e tipo (agregar o fetch capado quando o
 * endpoint de breakdown falha) é degradação graciosa deliberada, herdada do app
 * anterior — não é a fonte preferida.
 */
import { createQuery, queryOptions } from '@tanstack/svelte-query';
import { differenceInCalendarDays, parse } from 'date-fns';
import { getByTypeData, getTimeseries } from '$lib/api/occurrences';
import { shouldRetryQuery } from '$lib/data/dataState';
import { serverGranularity, type Granularity } from '$lib/data/timeseries';
import type {
	ByTypeQueryParams,
	ByTypeResponse,
	StatsQueryParams,
	TimeseriesResponse
} from '$lib/data/api-types';

// Reexportados para as figuras terem um ponto de import só. As opções em si
// vivem em `query/occurrences.ts` (o mapa usa as mesmas chaves de cache, então
// a hora × dia e o breakdown por bairro não custam requisição extra).
export {
	createByNeighborhoodQuery,
	createMapPointsQuery,
	MAP_POINTS_TAKE
} from '$lib/query/occurrences';

const STALE_TIME_MS = 5 * 60 * 1000;

// --- Granularidade --------------------------------------------------------

/**
 * Granularidade apropriada ao intervalo (AC-5).
 *
 * O critério é o número de pontos que o gráfico ganharia: um recorte de 7 dias
 * em bucket mensal vira uma barra só, e três anos em bucket diário vira mil
 * pontos ilegíveis. Os cortes miram ~30–90 pontos por painel.
 *
 * Intervalo aberto (sem uma das pontas) não dá para medir — cai em "mês", que é
 * o que não explode em nenhum tamanho de recorte.
 */
export function granularityForRange(params: StatsQueryParams): Granularity {
	const days = spanInDays(params.initialdate, params.finaldate);
	if (days === null) return 'month';
	if (days <= 62) return 'day';
	if (days <= 400) return 'week';
	if (days <= 1830) return 'month';
	return 'year';
}

function spanInDays(initialdate?: string, finaldate?: string): number | null {
	if (!initialdate || !finaldate) return null;
	const start = parse(initialdate, 'yyyy-MM-dd', new Date());
	const end = parse(finaldate, 'yyyy-MM-dd', new Date());
	if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
	return Math.abs(differenceInCalendarDays(end, start)) + 1;
}

// --- Série temporal -------------------------------------------------------

export const timeseriesQueryKey = (params: StatsQueryParams, granularity: Granularity) =>
	['timeseries', granularity, params] as const;

/**
 * `/occurrences/timeseries/` no recorte atual. "Ano" não é granularidade do
 * servidor: pede-se mês e `toTrendPoints` soma por ano no cliente (já testado
 * em `lib/data/timeseries.ts`).
 */
export function timeseriesQueryOptions(params: StatsQueryParams, granularity: Granularity) {
	return queryOptions<TimeseriesResponse>({
		queryKey: timeseriesQueryKey(params, granularity),
		queryFn: () => getTimeseries({ ...params, granularity: serverGranularity(granularity) }),
		staleTime: STALE_TIME_MS,
		retry: shouldRetryQuery
	});
}

/** Versão reativa — svelte-query 6 recebe as opções como **accessor**. */
export function createTimeseriesQuery(
	params: () => StatsQueryParams,
	granularity: () => Granularity
) {
	return createQuery(() => timeseriesQueryOptions(params(), granularity()));
}

// --- Breakdown por tipo ---------------------------------------------------

export const byTypeQueryKey = (params?: ByTypeQueryParams) => ['byType', params] as const;

export function byTypeQueryOptions(params?: ByTypeQueryParams, options?: { enabled?: boolean }) {
	return queryOptions<ByTypeResponse>({
		queryKey: byTypeQueryKey(params),
		queryFn: () => getByTypeData(params),
		enabled: options?.enabled ?? true,
		staleTime: STALE_TIME_MS,
		retry: shouldRetryQuery
	});
}

export function createByTypeQuery(
	params: () => ByTypeQueryParams | undefined,
	enabled: () => boolean = () => true
) {
	return createQuery(() => byTypeQueryOptions(params(), { enabled: enabled() }));
}
