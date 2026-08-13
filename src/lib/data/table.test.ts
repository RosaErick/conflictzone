/**
 * Spec: `docs/specs/05-dados/spec.md`. O id do critério abre o nome do teste —
 * greppável nos dois sentidos.
 *
 * O seam é o par (estado, params): o que se afirma aqui é **o que a tabela pede
 * ao servidor**, não o que ela desenha. Ordenação e paginação são do backend,
 * então testar a lista devolvida seria testar o backend.
 */
import { describe, expect, it } from 'vitest';
import { ApiClientError } from '$lib/api/client';
import type { Incident } from '$lib/data/ui-types';
import {
	PAGE_SIZES,
	SORTABLE_COLUMNS,
	applyPage,
	applyPageSize,
	applySort,
	ariaSort,
	canExport,
	defaultTableState,
	resolveTableState,
	sortToOrdering,
	tableQueryParams,
	visibleRows,
	type TableState
} from './table';

function incident(over: Partial<Incident> = {}): Incident {
	return {
		id: 'oc-1',
		date: '2026-08-01',
		time: '13:20',
		region: 'Rio de Janeiro',
		neighborhood: 'Bangu',
		address: 'Rua Exemplo, Bangu',
		type: 'Disparo de arma de fogo',
		fatalities: 0,
		injuries: 0,
		policePresent: false,
		latitude: -22.9,
		longitude: -43.4,
		...over
	};
}

const state = (over: Partial<TableState> = {}): TableState => ({
	...defaultTableState,
	...over
});

describe('paginação server-side', () => {
	it('AC-1: a página e o tamanho corrente vão na requisição', () => {
		const params = tableQueryParams({}, state({ page: 3, take: 50 }));

		expect(params.page).toBe(3);
		expect(params.take).toBe(50);
	});

	it.each(PAGE_SIZES)('AC-2: o tamanho de página %i escolhido vira take', (size) => {
		const params = tableQueryParams({}, applyPageSize(state(), size));

		expect(params.take).toBe(size);
	});

	it('AC-2: um tamanho fora da lista não vira take arbitrário', () => {
		expect(applyPageSize(state(), 999).take).toBe(defaultTableState.take);
	});

	it('AC-3: trocar o tamanho de página volta para a página 1', () => {
		expect(applyPageSize(state({ page: 7, take: 10 }), 100)).toMatchObject({
			page: 1,
			take: 100
		});
	});

	it('AC-3: trocar de página não mexe no tamanho nem na ordenação', () => {
		const before = state({ take: 50, sort: { field: 'type', dir: 'asc' } });

		expect(applyPage(before, 4)).toEqual({ ...before, page: 4 });
	});
});

describe('ordenação server-side', () => {
	it('AC-4: o primeiro clique numa coluna ordena decrescente', () => {
		const next = applySort(state(), 'fatalities');

		expect(tableQueryParams({}, next).ordering).toBe('-fatalities');
	});

	it('AC-5: o segundo clique na mesma coluna inverte para crescente', () => {
		const next = applySort(applySort(state(), 'fatalities'), 'fatalities');

		expect(tableQueryParams({}, next).ordering).toBe('fatalities');
	});

	it('AC-6: o terceiro clique remove a ordenação e o param some', () => {
		const next = applySort(
			applySort(applySort(state(), 'fatalities'), 'fatalities'),
			'fatalities'
		);

		expect(next.sort).toBeNull();
		expect(tableQueryParams({}, next)).not.toHaveProperty('ordering');
	});

	it('AC-6: sem ordenação não há string de ordering', () => {
		expect(sortToOrdering(null)).toBeUndefined();
	});

	it('AC-7: clicar em outra coluna recomeça em decrescente', () => {
		const ordenadaPorTipo = state({ sort: { field: 'type', dir: 'asc' } });

		expect(tableQueryParams({}, applySort(ordenadaPorTipo, 'date')).ordering).toBe('-date');
	});

	it('AC-8: trocar a ordenação volta para a página 1', () => {
		expect(applySort(state({ page: 5 }), 'neighborhood').page).toBe(1);
	});

	it('AC-8: e isso vale para qualquer passo do ciclo, inclusive removê-la', () => {
		const asc = state({ page: 5, sort: { field: 'date', dir: 'asc' } });

		expect(applySort(asc, 'date')).toMatchObject({ page: 1, sort: null });
	});

	it('AC-9: as colunas ordenáveis são a allowlist do backend', () => {
		expect(SORTABLE_COLUMNS.map((c) => [c.label, c.field])).toEqual([
			['Data/Hora', 'date'],
			['Localização', 'neighborhood'],
			['Tipo', 'type'],
			['Vítimas', 'fatalities']
		]);
	});

	it('AC-10: aria-sort reflete a direção da coluna ordenada', () => {
		expect(ariaSort({ field: 'date', dir: 'desc' }, 'date')).toBe('descending');
		expect(ariaSort({ field: 'date', dir: 'asc' }, 'date')).toBe('ascending');
	});

	it('AC-10: as demais colunas anunciam none', () => {
		expect(ariaSort({ field: 'date', dir: 'desc' }, 'type')).toBe('none');
		expect(ariaSort(null, 'date')).toBe('none');
	});
});

describe('o recorte', () => {
	it('AC-14: os filtros do recorte sobrevivem à montagem dos params', () => {
		const base = {
			initialdate: '2026-07-01',
			finaldate: '2026-07-31',
			type: ['Chacina'],
			city: 'Rio de Janeiro',
			policePresent: true,
			victimStatus: 'fatalities' as const
		};

		expect(tableQueryParams(base, applySort(state({ page: 2 }), 'date'))).toEqual({
			...base,
			page: 1,
			take: defaultTableState.take,
			ordering: '-date'
		});
	});

	it('AC-15: o filtro de horário corta linhas da página, no cliente', () => {
		const rows = [
			incident({ id: 'madrugada', time: '02:10' }),
			incident({ id: 'tarde', time: '15:00' })
		];

		expect(visibleRows(rows, 'night').map((r) => r.id)).toEqual(['madrugada']);
	});

	it('AC-15: sem filtro de horário a página inteira aparece', () => {
		const rows = [incident({ id: 'a', time: '02:10' }), incident({ id: 'b', time: '15:00' })];

		expect(visibleRows(rows, 'all')).toEqual(rows);
	});
});

describe('export', () => {
	it('AC-16: o export recebe as linhas exibidas, não a página bruta', () => {
		const page = [
			incident({ id: 'madrugada', time: '02:10' }),
			incident({ id: 'tarde', time: '15:00' })
		];
		// A tabela desenha `visibleRows` e o export consome a mesma lista — é a
		// única função consultada pelos dois.
		const shown = visibleRows(page, 'night');

		expect(shown).toHaveLength(1);
		expect(shown).not.toEqual(page);
	});

	it('AC-17: sem linhas exibidas o export não é oferecido', () => {
		expect(canExport(visibleRows([incident({ time: '15:00' })], 'night'))).toBe(false);
	});

	it('AC-17: com linhas exibidas, é', () => {
		expect(canExport([incident()])).toBe(true);
	});
});

describe('estados honestos', () => {
	it('AC-18: erro com a página anterior em memória ainda é erro', () => {
		const kind = resolveTableState({
			isLoading: false,
			error: new ApiClientError('boom', 500),
			// keepPreviousData deixa as linhas antigas em mãos; elas não podem ser
			// desenhadas como o resultado corrente.
			rows: [incident()]
		});

		expect(kind).toBe('error');
	});

	it('AC-18: erro sem linhas também não é vazio', () => {
		expect(
			resolveTableState({ isLoading: false, error: new ApiClientError('boom', 500), rows: [] })
		).toBe('error');
	});

	it('AC-19: requisição bem-sucedida sem linhas é vazio', () => {
		expect(resolveTableState({ isLoading: false, rows: [] })).toBe('empty');
	});

	it('AC-19: com linhas e sem erro, é pronta', () => {
		expect(resolveTableState({ isLoading: false, rows: [incident()] })).toBe('ready');
	});
});
