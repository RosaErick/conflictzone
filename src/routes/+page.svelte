<script lang="ts">
	import Provenance from '$lib/components/Provenance.svelte';
	import Lede from '$lib/components/Lede.svelte';
	import DateRange from '$lib/components/DateRange.svelte';
	import Filters from '$lib/components/Filters.svelte';
	import Map from '$lib/components/map/Map.svelte';
	import Figures from '$lib/components/figures/Figures.svelte';
	import { toggleType } from '$lib/components/figures/Types.svelte';
	import { page } from '$app/state';
	import { createFilterState } from '$lib/state/filters.svelte';
	import type { ThemeState } from '$lib/state/theme.svelte';
	import { getContext } from 'svelte';
	import { createFilterOptionsQuery } from '$lib/query/filters';
	import {
		createStatsQuery,
		createPreviousStatsQuery,
		createByNeighborhoodQuery
	} from '$lib/query/stats';
	import { filtersToApiParams } from '$lib/data/filters';
	import { resolveDataState } from '$lib/data/dataState';
	import { buildLede } from '$lib/data/lede';

	// The vertical order below IS the argument (docs/decisions.md ADR-001):
	// resident → journalist → analyst, descending. It is expressed as document
	// order on purpose — no CSS reordering — so reading this file is reading the
	// page. Do not hoist the controls back above the finding; that is the console
	// convention this project deliberately left behind (spec 00-shell AC-1).
	const filters = createFilterState();
	// O mapa, os plots e a grade hora×dia desenham fora do CSS e precisam do
	// valor absoluto do tema — daí ele descer explicitamente até eles.
	const theme = getContext<ThemeState>('cz:theme');

	const params = $derived(filtersToApiParams(filters.value));

	// Type options follow the selected period — see lib/query/filters.ts.
	const filterOptions = createFilterOptionsQuery(() => ({
		initialdate: params.initialdate,
		finaldate: params.finaldate
	}));

	const stats = createStatsQuery(() => params);
	const previousStats = createPreviousStatsQuery(() => params);
	const byNeighborhood = createByNeighborhoodQuery(() => params);

	// spec 01-lede AC-11: the lede follows the recorte. It is derived from the
	// queries, so a filter change flows params → query → lede with no extra
	// wiring. `buildLede` stays pure and unaware that filters exist.
	const lede = $derived(
		buildLede({
			state: resolveDataState({
				isLoading: stats.isLoading,
				error: stats.error,
				hasData: Boolean(stats.data)
			}),
			params,
			stats: stats.data,
			previousStats: previousStats.data,
			// by-neighborhood degrades gracefully: if it fails, the lede simply
			// omits the concentration clause rather than blocking the whole thing.
			byNeighborhood: byNeighborhood.data?.data ?? null
		})
	);
</script>

<main class="mx-auto max-w-6xl px-6 pt-12 pb-16">
	<!-- ── Camada 1 — morador: o achado, depois o mapa ──────────────────── -->

	<!-- O lede é a única coisa acima do mapa, e ganha o espaço de um lede: largura
	     de leitura própria (o resto da página é largo por causa do mapa e das
	     figuras, mas uma frase em 6xl seria ilegível). -->
	<section aria-label="Resumo do período">
		<Lede {lede} />
	</section>

	<!-- Sem aria-label aqui: o próprio `Map.svelte` já é uma região nomeada, e
	     duas regiões aninhadas com o mesmo nome viram duas entradas idênticas na
	     navegação por marcos do leitor de tela. -->
	<div class="mt-10">
		<!-- O mapa é dono das próprias queries e do próprio estado de erro, então
		     uma falha de WebGL ou de chunk fica contida aqui (spec 02-map AC-14).
		     `urlMode` vence o localStorage (AC-9). -->
		<Map params={params} urlMode={page.url.searchParams.get('mapa')} theme={theme.value} />
	</div>

	<!-- ── Controles — abaixo do achado, nunca acima ────────────────────── -->

	<section aria-label="Filtros" class="section mt-14">
		<h2 class="eyebrow">Recorte</h2>
		<div class="mt-3 flex flex-wrap items-center gap-3">
			<DateRange
				value={filters.value.dateRange}
				onChange={(dateRange) => filters.set({ ...filters.value, dateRange })}
			/>
			<Filters
				filters={filters.value}
				onChange={(next) => filters.set(next)}
				types={filterOptions.data?.types ?? []}
				typesLoading={filterOptions.isLoading}
			/>
		</div>
	</section>

	<!-- ── Camada 2 — jornalista: as figuras que sustentam a frase ──────── -->

	<section aria-label="Figuras" class="section mt-14">
		<h2 class="eyebrow">Leituras do período</h2>
		<div class="mt-6">
			<Figures
				{params}
				theme={theme.value}
				selectedTypes={filters.value.incidentTypes}
				onToggleType={(type) =>
					filters.set({
						...filters.value,
						incidentTypes: toggleType(filters.value.incidentTypes, type)
					})}
			/>
		</div>
	</section>

	<!-- ── Camada 3 — analista: proveniência e a saída para os dados ────── -->

	<footer class="section mt-16">
		<h2 class="eyebrow">Procedência</h2>
		<div class="mt-3">
			<Provenance />
		</div>
	</footer>
</main>
