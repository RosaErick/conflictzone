/**
 * A query da tabela de `/dados`.
 *
 * Camada: `lib/api/*` (I/O puro) → **este arquivo** (svelte-query) → componente.
 * Fina de propósito: toda a decisão de *o que pedir* mora em
 * `lib/data/table.ts`, puro e testado. Aqui só sobra como pedir.
 *
 * Diferente do fetch do mapa, esta query **não** tem teto próprio de `take`: o
 * `take` é a escolha do leitor no seletor de itens por página, e o backend
 * pagina de verdade.
 */
import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
import { getOccurrences } from '$lib/api/occurrences';
import { shouldRetryQuery } from '$lib/data/dataState';
import type { OccurrenceQueryParams, OccurrencesResponse } from '$lib/data/api-types';

const STALE_TIME_MS = 5 * 60 * 1000;

export const tableQueryKey = (params: OccurrenceQueryParams) => ['occurrences', params] as const;

/**
 * `placeholderData: keepPreviousData` é o que sustenta o AC-20: enquanto a
 * próxima página está em voo, as linhas anteriores continuam na tela e a região
 * não colapsa para a altura de um spinner. O componente distingue as duas
 * situações por `isFetching` e marca as linhas como desatualizadas — mostrar
 * dado velho sem dizer que é velho seria o outro extremo.
 */
export function createTableQuery(params: () => OccurrenceQueryParams) {
	return createQuery<OccurrencesResponse>(() => ({
		queryKey: tableQueryKey(params()),
		queryFn: () => getOccurrences(params()),
		placeholderData: keepPreviousData,
		staleTime: STALE_TIME_MS,
		retry: shouldRetryQuery
	}));
}
