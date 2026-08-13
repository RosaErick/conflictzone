/**
 * Density grid query — `/occurrences/density/`.
 *
 * 🐛 **O bug que esta camada existe para consertar.** No React,
 * `useDensity` tinha `enabled: enabled && Boolean(params?.bbox)`, mas o chamador
 * (`Index.tsx`) passava **de propósito** sem bbox — "densidade da cidade
 * inteira". A query nunca habilitou, `/occurrences/density/` nunca foi chamado,
 * e o heatmap caía em silêncio no fallback de pesar 2.000 pontos crus. A
 * densidade nunca funcionou em produção.
 *
 * Aqui **não existe gate de bbox**: sem bbox é o caso normal (AC-2), não uma
 * condição inválida. O único gate é o modo do mapa — não faz sentido buscar
 * densidade em modo pontos.
 *
 * Camada: `lib/api/*` (I/O puro) → **este arquivo** (svelte-query) → componente.
 */
import { createQuery, queryOptions } from '@tanstack/svelte-query';
import { getDensity } from '$lib/api/occurrences';
import { shouldRetryQuery } from '$lib/data/dataState';
import { CELL_MAX, CELL_MIN } from '$lib/map/map';
import type { DensityQueryParams, DensityResponse } from '$lib/data/api-types';

const STALE_TIME_MS = 5 * 60 * 1000;

/** Cache key. O objeto inteiro de params entra na chave (inclui `cell`). */
export const densityQueryKey = (params?: DensityQueryParams) => ['density', params] as const;

/**
 * Grid cell side (degrees) for a zoom level.
 *
 * Discreto de propósito: `cell` faz parte da chave de cache, então um valor
 * contínuo por zoom faria refetch a cada scroll do mouse. Quatro degraus dão o
 * comportamento pedido pelo AC-3 (a célula diminui ao aproximar) com no máximo
 * quatro entradas de cache. Sempre dentro do intervalo que o backend aceita —
 * ele clampa em 0.001–0.05 e nós não dependemos desse clamp.
 */
export function cellForZoom(zoom: number): number {
	const raw = zoom >= 14 ? 0.002 : zoom >= 12 ? 0.005 : zoom >= 10 ? 0.01 : 0.02;
	return Math.min(CELL_MAX, Math.max(CELL_MIN, raw));
}

/**
 * Query options for the density grid.
 *
 * `enabled` reflete **só** o modo do mapa. Nenhuma condição de bbox: um recorte
 * da cidade inteira é um pedido legítimo (AC-1, AC-2).
 */
export function densityQueryOptions(
	params?: DensityQueryParams,
	options?: { enabled?: boolean }
) {
	return queryOptions<DensityResponse>({
		queryKey: densityQueryKey(params),
		queryFn: () => getDensity(params),
		enabled: options?.enabled ?? true,
		staleTime: STALE_TIME_MS,
		retry: shouldRetryQuery
	});
}

/**
 * Reactive density query. `params` e `enabled` são **accessors** — é assim que
 * o svelte-query 6 recebe opções reativas (`createQuery(() => options)`).
 */
export function createDensityQuery(
	params: () => DensityQueryParams | undefined,
	enabled: () => boolean = () => true
) {
	return createQuery(() => densityQueryOptions(params(), { enabled: enabled() }));
}
