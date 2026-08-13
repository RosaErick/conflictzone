<script lang="ts">
	// Camada 3 — analista. A tabela vive aqui e não na superfície principal:
	// era a maior fonte de "cara de dashboard" na página inicial do app anterior
	// (docs/decisions.md ADR-010). Spec: docs/specs/05-dados/spec.md.
	import { page } from '$app/state';
	import Table from '$lib/components/table/Table.svelte';
	import DetailModal from '$lib/components/table/DetailModal.svelte';
	import ExportMenu from '$lib/components/table/ExportMenu.svelte';
	import { createTableQuery } from '$lib/query/table';
	import { filtersFromSearchParams, filtersToApiParams } from '$lib/data/filters';
	import { formatRangeLabel } from '$lib/data/dateRange';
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

	// O recorte é o da URL — o mesmo link que a página inicial produz. Aqui ele é
	// só lido: quem muda filtro muda em `/`, onde os controles vivem. Isso mantém
	// uma origem única para o recorte e evita dois lugares que escrevem a query
	// string com regras diferentes (spec 00-shell AC-2/AC-4).
	const filters = $derived(filtersFromSearchParams(page.url.searchParams));
	const baseParams = $derived(filtersToApiParams(filters));

	let table = $state<TableState>(defaultTableState);

	// Página, tamanho e ordenação são do servidor; ver lib/data/table.ts (AC-1,
	// AC-14). Nada é ordenado nem paginado no cliente.
	const params = $derived(tableQueryParams(baseParams, table));
	const query = createTableQuery(() => params);

	// Trocar de recorte pela URL invalida o número da página do mesmo jeito que
	// trocar de ordenação (AC-8): página 5 de outro recorte é outro endereço.
	// Começa vazio de propósito: ler `baseParams` aqui capturaria só o valor
	// inicial. A primeira passada do efeito apenas registra o recorte corrente.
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
	// visíveis: uma página inteira escondida pelo horário não é "recorte vazio",
	// e o aviso de horário explica o que houve (AC-18, AC-19).
	const dataState = $derived(
		resolveTableState({ isLoading: query.isLoading, error: query.error, rows: pageRows })
	);

	let selected = $state<Incident | null>(null);

	const onSort = (field: SortableField) => (table = applySort(table, field));
	const onPage = (n: number) => (table = applyPage(table, n));
	const onPageSize = (n: number) => (table = applyPageSize(table, n));
</script>

<svelte:head><title>Dados — Conflict Zone</title></svelte:head>

<main class="mx-auto max-w-6xl px-6 py-10">
	<h1 class="font-serif text-2xl">Dados</h1>
	<p class="text-ink-muted mt-2">
		Ocorrências do recorte selecionado, paginadas e ordenáveis. Export em CSV e JSON.
	</p>

	<section class="panel mt-8" aria-label="Tabela de ocorrências">
		<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
			<p class="text-ink-muted text-sm">
				Recorte: {formatRangeLabel(filters.dateRange)} ·
				<a href="/" class="text-ink underline underline-offset-2">ajustar filtros</a>
			</p>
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
			onSelect={(incident) => (selected = incident)}
		/>
	</section>

	<DetailModal incident={selected} onClose={() => (selected = null)} />
</main>
