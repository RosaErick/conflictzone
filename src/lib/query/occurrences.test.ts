/**
 * Seam da query dos pontos do mapa. Mesmo método do `density.test.ts`: um
 * `QueryObserver` real contra um `fetch` espionado, para que o que se afirma
 * seja a **requisição**, não o desenho.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/svelte-query';
import {
	MAP_POINTS_TAKE,
	byNeighborhoodQueryOptions,
	mapPointsQueryOptions
} from './occurrences';

function stubFetch(payload: unknown) {
	const fetchMock = vi.fn(async () => ({
		ok: true,
		status: 200,
		statusText: 'OK',
		json: async () => payload
	}));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

type Options =
	| ReturnType<typeof mapPointsQueryOptions>
	| ReturnType<typeof byNeighborhoodQueryOptions>;

async function observe(options: Options) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	// Um observer só para dois shapes de resposta: o teste olha a URL pedida, e
	// o tipo do payload não muda nada aqui.
	const observer = new QueryObserver(client, client.defaultQueryOptions(options as never));
	const unsubscribe = observer.subscribe(() => {});
	return { unsubscribe };
}

function firstUrl(fetchMock: ReturnType<typeof stubFetch>): URL {
	return new URL(String((fetchMock.mock.calls[0] as unknown[])[0]));
}

describe('pontos do mapa — o seam da query', () => {
	beforeEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it('AC-15: o filtro de tipo vai na requisição de pontos', async () => {
		const fetchMock = stubFetch({ data: [], meta: {} });
		const { unsubscribe } = await observe(
			mapPointsQueryOptions({ type: ['Chacina'], initialdate: '2026-07-01' })
		);

		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
		const url = firstUrl(fetchMock);
		expect(url.pathname).toBe('/occurrences/');
		expect(url.searchParams.getAll('type')).toEqual(['Chacina']);
		expect(url.searchParams.get('initialdate')).toBe('2026-07-01');
		unsubscribe();
	});

	it('AC-4: o lote de pontos é grande o bastante para o clustering em zoom baixo', async () => {
		const fetchMock = stubFetch({ data: [], meta: {} });
		const { unsubscribe } = await observe(mapPointsQueryOptions({}));

		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
		expect(firstUrl(fetchMock).searchParams.get('take')).toBe(String(MAP_POINTS_TAKE));
		unsubscribe();
	});

	it('AC-6: o coroplético pede o breakdown por bairro do recorte inteiro', async () => {
		const fetchMock = stubFetch({ data: [] });
		const { unsubscribe } = await observe(
			byNeighborhoodQueryOptions({ type: ['Chacina'] }, { enabled: true })
		);

		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
		const url = firstUrl(fetchMock);
		expect(url.pathname).toBe('/occurrences/by-neighborhood/');
		expect(url.searchParams.getAll('type')).toEqual(['Chacina']);
		unsubscribe();
	});

	it('AC-6: fora do modo coroplético o breakdown não é pedido', async () => {
		const fetchMock = stubFetch({ data: [] });
		const { unsubscribe } = await observe(byNeighborhoodQueryOptions({}, { enabled: false }));

		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(fetchMock).not.toHaveBeenCalled();
		unsubscribe();
	});
});
