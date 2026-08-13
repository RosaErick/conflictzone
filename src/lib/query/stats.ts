import { createQuery } from '@tanstack/svelte-query';
import { getStats, getByNeighborhood } from '$lib/api/occurrences';
import { previousPeriodParams } from '$lib/data/filters';
import type { StatsQueryParams } from '$lib/data/api-types';

/**
 * Queries that feed the lede.
 *
 * These are deliberately NOT the capped `/occurrences/` fetch. The lede asserts
 * things in the reader's face, so it reads the whole-dataset endpoints
 * (`/stats/`, `/occurrences/by-neighborhood/`) — a headline computed over 2000
 * rows of a longer period would simply be wrong.
 *
 * `createQuery` takes an accessor (a function returning options), which is what
 * makes it re-run when the params rune changes.
 */
export function createStatsQuery(params: () => StatsQueryParams) {
	return createQuery(() => ({
		queryKey: ['stats', params()],
		queryFn: () => getStats(params())
	}));
}

/**
 * `/stats/` for the period immediately before the current one, same duration.
 * Disabled when the range isn't bounded on both ends — there is no "previous"
 * to compare against, and the lede then simply omits the variation clause
 * (spec 01-lede AC-4).
 */
export function createPreviousStatsQuery(params: () => StatsQueryParams) {
	const previous = () => previousPeriodParams(params());

	return createQuery(() => {
		const prev = previous();
		return {
			queryKey: ['stats', 'previous', prev],
			queryFn: () => getStats(prev!),
			enabled: prev !== null
		};
	});
}

export function createByNeighborhoodQuery(params: () => StatsQueryParams) {
	return createQuery(() => ({
		queryKey: ['by-neighborhood', params()],
		queryFn: () => getByNeighborhood(params())
	}));
}
