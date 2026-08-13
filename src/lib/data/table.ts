/**
 * A tabela de `/dados`, na parte que não é desenho: o que ela **pede ao
 * servidor** e o que ela **mostra do que voltou**.
 *
 * Puro por contrato (`CLAUDE.md`): sem framework, sem fetch, sem DOM. É o que
 * permite falsificar quase toda a spec `05-dados` num runner `node`.
 *
 * A regra que este módulo protege: **ordenação e paginação são do servidor.**
 * Ordenar `data` no cliente ordenaria a *página*, e "as ocorrências com mais
 * vítimas do período" viraria "as com mais vítimas entre estas 20" — outra
 * afirmação, e falsa. A única coisa que este módulo filtra no cliente é o
 * horário, porque a API não tem parâmetro de hora (atalho no ledger do
 * roadmap).
 */
import type { OccurrenceQueryParams } from '$lib/data/api-types';
import { filterByTimeOfDay, type FilterState } from '$lib/data/filters';
import { resolveDataState, type DataStateKind } from '$lib/data/dataState';
import type { Incident, TableSort } from '$lib/data/ui-types';

/**
 * Colunas ordenáveis → campo do `ordering` do backend. É a mesma allowlist do
 * `ORDERING_FIELDS` em `conflictzone-api/api/selectors.py`; um campo fora dela
 * devolve 400 (spec 05-dados AC-9).
 */
export const SORTABLE_COLUMNS = [
	{ field: 'date', label: 'Data/Hora' },
	{ field: 'neighborhood', label: 'Localização' },
	{ field: 'type', label: 'Tipo' },
	{ field: 'fatalities', label: 'Vítimas' }
] as const;

export type SortableField = (typeof SORTABLE_COLUMNS)[number]['field'];

/** Tamanhos de página oferecidos no seletor (AC-2). */
export const PAGE_SIZES = [10, 20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export interface TableState {
	/** 1-based, como o `page` do backend. */
	page: number;
	take: PageSize;
	sort: TableSort;
}

export const defaultTableState: TableState = { page: 1, take: 20, sort: null };

export function isPageSize(value: number): value is PageSize {
	return (PAGE_SIZES as readonly number[]).includes(value);
}

/** Troca de página, e só isso. */
export function applyPage(state: TableState, page: number): TableState {
	return { ...state, page: Math.max(1, Math.trunc(page)) };
}

/**
 * Troca o tamanho da página **e volta para a página 1** (AC-3). Sem o reset, a
 * tabela pediria uma página que pode não existir mais no novo tamanho, e o
 * vazio resultante lê como "não há dados" em vez de "você saiu da faixa".
 *
 * Um tamanho fora da lista cai no padrão em vez de virar `take` arbitrário —
 * o `<select>` só oferece os quatro, mas o estado não depende disso.
 */
export function applyPageSize(state: TableState, take: number): TableState {
	return { ...state, take: isPageSize(take) ? take : defaultTableState.take, page: 1 };
}

/**
 * Cicla a ordenação da coluna clicada e volta para a página 1 (AC-4…AC-8):
 *
 *   nenhum → decrescente → crescente → nenhum
 *
 * Decrescente primeiro porque é o que se procura (mais recente, mais vítimas).
 * O ciclo é **por coluna**: clicar numa coluna diferente sempre recomeça em
 * decrescente, em vez de herdar a direção da anterior — herdar produziria, no
 * primeiro clique da coluna nova, uma ordem que ninguém pediu.
 *
 * Página 5 de uma ordem não tem relação com a página 5 de outra; manter o
 * número seria manter um endereço que perdeu o sentido.
 */
export function applySort(state: TableState, field: SortableField): TableState {
	const next: TableSort =
		state.sort?.field !== field
			? { field, dir: 'desc' }
			: state.sort.dir === 'desc'
				? { field, dir: 'asc' }
				: null;

	return { ...state, sort: next, page: 1 };
}

/** `{ field, dir }` → `"-date"` / `"date"`; `null` → sem `ordering` (AC-6). */
export function sortToOrdering(sort: TableSort): string | undefined {
	if (!sort) return undefined;
	return sort.dir === 'desc' ? `-${sort.field}` : sort.field;
}

/**
 * Valor de `aria-sort` do `<th>` (AC-10). A seta é cor e forma; isto é o que
 * existe para quem não vê a seta.
 */
export function ariaSort(
	sort: TableSort,
	field: SortableField
): 'none' | 'ascending' | 'descending' {
	if (sort?.field !== field) return 'none';
	return sort.dir === 'desc' ? 'descending' : 'ascending';
}

/**
 * Params da requisição: os filtros do recorte **mais** página, tamanho e
 * ordenação (AC-1, AC-14). Uma tabela que perde um filtro ativo mostra dado de
 * outro recorte com a cara do recorte pedido.
 */
export function tableQueryParams(
	base: OccurrenceQueryParams,
	state: TableState
): OccurrenceQueryParams {
	const ordering = sortToOrdering(state.sort);
	return {
		...base,
		page: state.page,
		take: state.take,
		...(ordering ? { ordering } : {})
	};
}

/**
 * As linhas que a tabela desenha — a página do servidor, menos o que o filtro
 * de horário esconde (AC-15).
 *
 * É a **única** função que a tabela e o export consultam (AC-16). Export e tela
 * discordando é o defeito mais caro desta feature: quem exporta afirma coisas
 * em público a partir do arquivo, não da tela.
 */
export function visibleRows(
	rows: Incident[],
	timeOfDay: FilterState['timeOfDay']
): Incident[] {
	return filterByTimeOfDay(rows, timeOfDay);
}

/** Um CSV só com cabeçalho é pior que nenhum: ele parece um resultado (AC-17). */
export function canExport(rows: Incident[]): boolean {
	return rows.length > 0;
}

/**
 * Estado a desenhar. Delega ao `dataState.ts` de propósito — a ordem de
 * prioridade dele já põe `error` acima de ter dado, que é exatamente o que a
 * tabela precisa com `keepPreviousData`: uma requisição que falhou não pode ser
 * desenhada como a página anterior ainda válida (AC-18), nem como vazio (AC-19).
 */
export function resolveTableState(input: {
	isLoading: boolean;
	error?: unknown;
	rows: Incident[];
}): DataStateKind {
	return resolveDataState({
		isLoading: input.isLoading,
		error: input.error,
		hasData: input.rows.length > 0
	});
}
