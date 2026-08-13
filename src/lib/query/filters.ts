import { createQuery } from '@tanstack/svelte-query';
import { getFilterOptions } from '$lib/api/occurrences';
import type { FiltersQueryParams } from '$lib/data/api-types';

/**
 * Occurrence-type options for the filter control.
 *
 * Scoped to the selected period on purpose: without a date range the backend
 * pages through the entire dataset to build the list, which is slow and has
 * been observed to 502. The type list must follow the same period the page is
 * showing — which is also the honest behaviour, since a type with no
 * occurrences in this period isn't a useful filter.
 */
export function createFilterOptionsQuery(params: () => FiltersQueryParams) {
	return createQuery(() => ({
		queryKey: ['filter-options', params()],
		queryFn: () => getFilterOptions(params())
	}));
}
