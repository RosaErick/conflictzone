import { goto } from '$app/navigation';
import { page } from '$app/state';
import {
	defaultFilters,
	filtersFromSearchParams,
	filtersToSearchParams,
	type FilterState
} from '$lib/data/filters';

/**
 * Filter state, with the URL as its home.
 *
 * One direction only, so there is never a URL→state→URL loop:
 *
 *   URL ──hydrate──▶ state ──goto(replaceState)──▶ URL
 *
 * The three `goto` options are load-bearing and each maps to a criterion in
 * docs/specs/00-shell/spec.md:
 *   replaceState — five filter changes must not cost five back-button presses (AC-3)
 *   keepFocus    — toggling a select must not throw focus back to <body>      (AC-5)
 *   noScroll     — and must not jump the page to the top                      (AC-5)
 *
 * Getting these right by hand is exactly why this project is on SvelteKit
 * (docs/decisions.md ADR-002).
 */
export function createFilterState() {
	// Hydrating from the URL also validates it: a malformed or out-of-range date
	// falls back to the default period rather than throwing (AC-6). That logic
	// lives in filtersFromSearchParams, already ported with tests.
	let filters = $state<FilterState>(
		typeof window === 'undefined' ? defaultFilters : filtersFromSearchParams(page.url.searchParams)
	);

	return {
		get value() {
			return filters;
		},

		set(next: FilterState) {
			filters = next;

			// Only write when the serialised string actually differs — without this
			// guard every unrelated navigation rewrites the URL.
			const params = filtersToSearchParams(next).toString();
			if (params === page.url.searchParams.toString()) return;

			goto(`?${params}`, { replaceState: true, keepFocus: true, noScroll: true });
		},

		reset() {
			this.set(defaultFilters);
		}
	};
}
