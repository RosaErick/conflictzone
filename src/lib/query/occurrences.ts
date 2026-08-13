/**
 * Queries que alimentam o mapa: os pontos e o breakdown por bairro.
 *
 * Camada: `lib/api/*` (I/O puro) → **este arquivo** (svelte-query) → componente.
 * O `QueryClient` vem do provider da aplicação; nada aqui o cria.
 */
import { createQuery, queryOptions } from '@tanstack/svelte-query';
import { getByNeighborhood, getOccurrences } from '$lib/api/occurrences';
import { shouldRetryQuery } from '$lib/data/dataState';
import type {
	ByNeighborhoodQueryParams,
	ByNeighborhoodResponse,
	OccurrenceQueryParams,
	OccurrencesResponse
} from '$lib/data/api-types';

const STALE_TIME_MS = 5 * 60 * 1000;

/**
 * Teto do lote de pontos do mapa. Atalho deliberado herdado do repo React: o
 * clustering é no cliente, então só existe o que está em memória. Gatilho de
 * upgrade: volume → clustering server-side (`ST_ClusterDBSCAN`).
 */
export const MAP_POINTS_TAKE = 2000;

export const occurrencesQueryKey = (params?: OccurrenceQueryParams) =>
	['occurrences', params] as const;

export const byNeighborhoodQueryKey = (params?: ByNeighborhoodQueryParams) =>
	['byNeighborhood', params] as const;

/** Pontos do mapa. Todo filtro ativo (inclusive `type`) entra nos params — AC-15. */
export function mapPointsQueryOptions(
	params?: OccurrenceQueryParams,
	options?: { enabled?: boolean }
) {
	const withTake: OccurrenceQueryParams = { ...params, take: params?.take ?? MAP_POINTS_TAKE };
	return queryOptions<OccurrencesResponse>({
		queryKey: occurrencesQueryKey(withTake),
		queryFn: () => getOccurrences(withTake),
		enabled: options?.enabled ?? true,
		staleTime: STALE_TIME_MS,
		retry: shouldRetryQuery
	});
}

/**
 * Breakdown por bairro sobre o dataset inteiro do recorte — a fonte de
 * intensidade do coroplético. Cobre mais que os pontos capados em
 * `MAP_POINTS_TAKE`, que é justamente o motivo de o coroplético não ser
 * calculado a partir deles.
 */
export function byNeighborhoodQueryOptions(
	params?: ByNeighborhoodQueryParams,
	options?: { enabled?: boolean }
) {
	return queryOptions<ByNeighborhoodResponse>({
		queryKey: byNeighborhoodQueryKey(params),
		queryFn: () => getByNeighborhood(params),
		enabled: options?.enabled ?? true,
		staleTime: STALE_TIME_MS,
		retry: shouldRetryQuery
	});
}

/** Versões reativas — svelte-query 6 recebe as opções como **accessor**. */
export function createMapPointsQuery(
	params: () => OccurrenceQueryParams | undefined,
	enabled: () => boolean = () => true
) {
	return createQuery(() => mapPointsQueryOptions(params(), { enabled: enabled() }));
}

export function createByNeighborhoodQuery(
	params: () => ByNeighborhoodQueryParams | undefined,
	enabled: () => boolean = () => true
) {
	return createQuery(() => byNeighborhoodQueryOptions(params(), { enabled: enabled() }));
}
