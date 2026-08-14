<script lang="ts">
	/**
	 * A tabela e tudo que ela precisa: query, paginação, ordenação, export e
	 * modal de detalhe.
	 *
	 * Extraído de `routes/dados/+page.svelte` para que a superfície principal e a
	 * rota `/dados` mostrem **a mesma** tabela em vez de duas implementações que
	 * divergem com o tempo.
	 *
	 * O recorte entra por prop (`filters`), não é lido da URL aqui: quem é dono do
	 * recorte é a rota. Na página inicial isso é o estado de filtro vivo; em
	 * `/dados` é o que veio da query string.
	 */
	import Table from './Table.svelte';
	import DetailModal from './DetailModal.svelte';
	import ExportMenu from './ExportMenu.svelte';
	import { createTableQuery } from '$lib/query/table';
	import { filtersToApiParams, type FilterState } from '$lib/data/filters';
	import { transformOccurrences } from '$lib/data/transformers';
	import {
		applyPage,
		applyPageSize,
		applySort,
		defaultTableState,
		resolveTableState,
		tableQueryParams,
		visibleRows,
		type SortableField,
		type TableState
	} from '$lib/data/table';
	import type { Incident } from '$lib/data/ui-types';

	interface Props {
		filters: FilterState;
		/** Repassado à tabela: "ver no mapa" de uma linha. */
		onFocusMap?: (incident: Incident) => void;
	}

	let { filters, onFocusMap }: Props = $props();

	const baseParams = $derived(filtersToApiParams(filters));

	let table = $state<TableState>(defaultTableState);

	// Página, tamanho e ordenação são do servidor; ver lib/data/table.ts (AC-1,
	// AC-14). Nada é ordenado nem paginado no cliente.
	const params = $derived(tableQueryParams(baseParams, table));
	const query = createTableQuery(() => params);

	// Trocar de recorte invalida o número da página do mesmo jeito que trocar de
	// ordenação (AC-8): página 5 de outro recorte é outro endereço. Começa vazio
	// de propósito — ler `baseParams` aqui capturaria só o valor inicial.
	let lastRecorte = '';
	$effect(() => {
		const key = JSON.stringify(baseParams);
		if (key === lastRecorte) return;
		lastRecorte = key;
		table = applyPage(table, 1);
	});

	// A página como o servidor devolveu…
	const pageRows = $derived(transformOccurrences(query.data?.data ?? []));
	// …e o que sobra dela depois do filtro de horário, que é client-side porque a
	// API não tem parâmetro de hora (AC-15, ledger do roadmap). Calculado UMA vez
	// e compartilhado com o export — export e tela discordando é o defeito mais
	// caro desta feature (AC-16).
	const rows = $derived(visibleRows(pageRows, filters.timeOfDay));
	const hiddenByTime = $derived(pageRows.length - rows.length);

	// O estado é resolvido sobre a página do servidor, não sobre as linhas
	// visíveis: uma página inteira escondida pelo horário não é "recorte vazio".
	const dataState = $derived(
		resolveTableState({ isLoading: query.isLoading, error: query.error, rows: pageRows })
	);

	let selected = $state<Incident | null>(null);

	const onSort = (field: SortableField) => (table = applySort(table, field));
	const onPage = (n: number) => (table = applyPage(table, n));
	const onPageSize = (n: number) => (table = applyPageSize(table, n));
</script>

<div class="mb-5 flex flex-wrap items-center justify-end gap-3">
	<ExportMenu {rows} />
</div>

<Table
	{rows}
	state={dataState}
	{table}
	{hiddenByTime}
	pagination={query.data?.pagination}
	isFetching={query.isFetching && !query.isLoading}
	{onSort}
	{onPage}
	{onPageSize}
	{onFocusMap}
	onSelect={(incident) => (selected = incident)}
/>

<DetailModal incident={selected} onClose={() => (selected = null)} />
