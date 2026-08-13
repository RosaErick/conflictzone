import { QueryClient } from '@tanstack/svelte-query';
import { shouldRetryQuery } from '$lib/data/dataState';

/**
 * The app's single QueryClient.
 *
 * The retry policy is ported from the React app, where it was won the hard way:
 * a 503 from this backend means "the data is stale", not "the request glitched".
 * Retrying it three times just makes the user wait to be told the same thing, so
 * 4xx and 503 get zero retries and fall straight into the `stale`/`error` state
 * the UI already knows how to draw. Everything else gets exactly one.
 *
 * `shouldRetryQuery` is the pure predicate (lib/data/dataState.ts) and is
 * covered by its own tests — do not inline this rule at a call site.
 */
export function createQueryClient() {
	return new QueryClient({
		defaultOptions: {
			queries: {
				retry: shouldRetryQuery,
				staleTime: 5 * 60 * 1000,
				refetchOnWindowFocus: false
			}
		}
	});
}
