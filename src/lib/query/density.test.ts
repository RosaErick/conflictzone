/**
 * Testes no **seam da query** — não no mapa.
 *
 * O bug da densidade sobreviveu no repo React porque a verificação era "olhar o
 * mapa": o heatmap sempre desenhava alguma coisa (o fallback de 2.000 pontos
 * crus), então nada parecia quebrado. O que estava quebrado era a *requisição*,
 * que nunca saía. Por isso a prova aqui é feita onde o bug morava: um
 * `QueryObserver` real (que é quem respeita `enabled`) contra um `fetch`
 * espionado.
 *
 * ⚠️ `queryClient.fetchQuery()` **não** serviria: ele ignora `enabled` e
 * passaria verde mesmo com o gate errado de volta.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/svelte-query';
import { CELL_MAX, CELL_MIN } from '$lib/map/map';
import { cellForZoom, densityQueryKey, densityQueryOptions } from './density';

const EMPTY_GRID = { type: 'FeatureCollection', features: [] };

function stubFetch() {
	const fetchMock = vi.fn(async () => ({
		ok: true,
		status: 200,
		statusText: 'OK',
		json: async () => EMPTY_GRID
	}));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

/** Roda a query como a aplicação roda: via observer, que respeita `enabled`. */
async function observe(options: ReturnType<typeof densityQueryOptions>) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const observer = new QueryObserver(client, client.defaultQueryOptions(options));
	const unsubscribe = observer.subscribe(() => {});
	return { unsubscribe, client };
}

/** URLs pedidas ao `fetch`, já parseadas. */
function requestedUrls(fetchMock: ReturnType<typeof stubFetch>): URL[] {
	return fetchMock.mock.calls.map((call) => new URL(String((call as unknown[])[0])));
}

describe('densidade — o seam da query', () => {
	beforeEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it('AC-1: a densidade chega ao mapa — /occurrences/density/ é realmente chamado', async () => {
		const fetchMock = stubFetch();
		const { unsubscribe } = await observe(
			densityQueryOptions(
				{ initialdate: '2026-07-01', finaldate: '2026-07-31', cell: 0.01 },
				{ enabled: true }
			)
		);

		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
		expect(requestedUrls(fetchMock)[0].pathname).toBe('/occurrences/density/');
		unsubscribe();
	});

	it('AC-2: densidade sem bbox é válida — a requisição acontece mesmo assim', async () => {
		const fetchMock = stubFetch();
		// Exatamente o que o React passava e a query engolia: cidade inteira,
		// sem bbox. Aqui isso TEM que virar requisição.
		const { unsubscribe } = await observe(
			densityQueryOptions({ initialdate: '2026-07-01', cell: 0.01 }, { enabled: true })
		);

		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
		const url = requestedUrls(fetchMock)[0];
		expect(url.pathname).toBe('/occurrences/density/');
		expect(url.searchParams.has('bbox')).toBe(false);
		unsubscribe();
	});

	it('AC-2: params ausentes por completo também disparam a requisição', async () => {
		const fetchMock = stubFetch();
		const { unsubscribe } = await observe(densityQueryOptions(undefined, { enabled: true }));

		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
		expect(requestedUrls(fetchMock)[0].pathname).toBe('/occurrences/density/');
		unsubscribe();
	});

	it('AC-2: o único gate é o modo do mapa — em modo pontos nada é pedido', async () => {
		const fetchMock = stubFetch();
		const { unsubscribe } = await observe(
			densityQueryOptions({ cell: 0.01 }, { enabled: false })
		);

		// Controle negativo: prova que o teste acima mede `enabled`, e não só
		// "o observer sempre busca".
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(fetchMock).not.toHaveBeenCalled();
		unsubscribe();
	});

	it('AC-15: o filtro de tipo vai na requisição de densidade', async () => {
		const fetchMock = stubFetch();
		const { unsubscribe } = await observe(
			densityQueryOptions({ type: ['Disparo de arma de fogo', 'Chacina'], cell: 0.01 }, { enabled: true })
		);

		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
		expect(requestedUrls(fetchMock)[0].searchParams.getAll('type')).toEqual([
			'Disparo de arma de fogo',
			'Chacina'
		]);
		unsubscribe();
	});

	it('AC-15: o filtro de tipo separa as entradas de cache', () => {
		expect(densityQueryKey({ type: 'Chacina' })).not.toEqual(densityQueryKey({}));
	});
});

describe('cellForZoom', () => {
	it('AC-3: a célula fica dentro do limite do backend em todo o intervalo de zoom', () => {
		for (let zoom = 0; zoom <= 22; zoom += 0.5) {
			expect(cellForZoom(zoom)).toBeGreaterThanOrEqual(CELL_MIN);
			expect(cellForZoom(zoom)).toBeLessThanOrEqual(CELL_MAX);
		}
	});

	it('AC-3: a célula diminui ao aproximar', () => {
		expect(cellForZoom(16)).toBeLessThan(cellForZoom(9));
	});

	it('AC-3: a célula nunca cresce ao aproximar', () => {
		for (let zoom = 0; zoom < 22; zoom += 0.5) {
			expect(cellForZoom(zoom + 0.5)).toBeLessThanOrEqual(cellForZoom(zoom));
		}
	});

	it('AC-3: assume poucos valores distintos — `cell` é chave de cache', () => {
		const values = new Set<number>();
		for (let zoom = 0; zoom <= 22; zoom += 0.25) values.add(cellForZoom(zoom));
		expect(values.size).toBeLessThanOrEqual(4);
	});
});
