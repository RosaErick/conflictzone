<script lang="ts">
	// A tabela agora vive TAMBÉM na superfície principal (ver a revisão da
	// ADR-010 em decisions.md). Esta rota continua existindo como endereço
	// próprio para a tabela — útil para linkar direto o recorte já ordenado —,
	// e usa exatamente o mesmo componente, não uma segunda implementação.
	import { page } from '$app/state';
	import TableSection from '$lib/components/table/TableSection.svelte';
	import { filtersFromSearchParams } from '$lib/data/filters';
	import { formatRangeLabel } from '$lib/data/dateRange';

	// Aqui o recorte é só LIDO da URL: quem muda filtro muda em `/`, onde os
	// controles vivem. Uma origem única para a query string (spec 00-shell
	// AC-2/AC-4).
	const filters = $derived(filtersFromSearchParams(page.url.searchParams));
</script>

<svelte:head><title>Dados — Conflict Zone</title></svelte:head>

<main class="mx-auto max-w-6xl px-6 pt-12 pb-16">
	<h1 class="font-serif text-2xl">Dados</h1>
	<p class="mt-2 text-ink-muted">
		Ocorrências do recorte selecionado, paginadas e ordenáveis. Export em CSV e JSON.
	</p>

	<section class="section mt-8" aria-label="Tabela de ocorrências">
		<p class="mb-1 text-sm text-ink-muted">
			Recorte: {formatRangeLabel(filters.dateRange)} ·
			<a href="/" class="text-ink underline underline-offset-2">ajustar filtros</a>
		</p>
		<TableSection {filters} />
	</section>
</main>
