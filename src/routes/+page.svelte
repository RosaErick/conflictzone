<script lang="ts">
	import Provenance from '$lib/components/Provenance.svelte';
	import Lede from '$lib/components/Lede.svelte';
	import FilterDock from '$lib/components/FilterDock.svelte';
	import Map from '$lib/components/map/Map.svelte';
	import Figures from '$lib/components/figures/Figures.svelte';
	import TableSection from '$lib/components/table/TableSection.svelte';
	import { toggleType } from '$lib/components/figures/Types.svelte';
	import { page } from '$app/state';
	import { createFilterState } from '$lib/state/filters.svelte';
	import { prefersReducedMotion } from '$lib/components/map/mapState';
	import { createMapTheme } from '$lib/state/mapTheme.svelte';
	import type { ThemeState } from '$lib/state/theme.svelte';
	import { getContext } from 'svelte';
	import { createFilterOptionsQuery } from '$lib/query/filters';
	import {
		createStatsQuery,
		createPreviousStatsQuery,
		createByNeighborhoodQuery
	} from '$lib/query/stats';
	import { filtersToApiParams, previousPeriodParams } from '$lib/data/filters';
	import { normalizePeriod } from '$lib/data/comparison';
	import { goto } from '$app/navigation';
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
	// Tema do mapa, separado do da página (padrão: segue a página).
	const mapTheme = createMapTheme(() => theme.value);

	const params = $derived(filtersToApiParams(filters.value));

	// Pedido de foco por bairro, do gráfico para o mapa. Objeto novo a cada
	// clique: pedir o mesmo bairro de novo é um pedido novo e tem que voar de
	// novo (spec 02-map AC-12).
	let focusNeighborhood = $state<{ name: string } | null>(null);

	// "Ver no mapa" de uma linha da tabela: a câmera vai até a ocorrência e ela
	// ganha um anel. Objeto novo a cada clique — pedir a mesma coordenada de
	// novo é um pedido novo e tem que voar de novo (spec 02-map AC-12).
	let focusPoint = $state<{ lng: number; lat: number } | null>(null);
	let highlightId = $state<string | null>(null);

	/**
	 * Os dois períodos da comparação. Vivem na rota porque são **recorte**, não
	 * estado interno do mapa — e por isso vão para a URL: uma comparação que não
	 * dá para mandar por link não serve para jornalista, que é metade do público
	 * (ADR-001).
	 *
	 * Semeados da URL quando ela traz; senão, do recorte da página: "depois" = o
	 * período selecionado, "antes" = o imediatamente anterior de mesma duração.
	 * Esse era o comportamento da versão anterior e **não podia** ter se perdido
	 * ao ganhar os seletores — abrir o modo comparar num mapa vazio obriga o
	 * leitor a configurar antes de ver qualquer coisa.
	 */
	const seedB = () => {
		const p = filtersToApiParams(filters.value);
		return p.initialdate && p.finaldate
			? { initialdate: p.initialdate, finaldate: p.finaldate }
			: null;
	};
	const seedA = () => {
		const prev = previousPeriodParams(filtersToApiParams(filters.value));
		return prev?.initialdate && prev?.finaldate
			? { initialdate: prev.initialdate, finaldate: prev.finaldate }
			: null;
	};

	const urlPeriod = (from: string, to: string) => {
		const a = page.url.searchParams.get(from);
		const b = page.url.searchParams.get(to);
		return a && b ? normalizePeriod({ initialdate: a, finaldate: b }) : null;
	};

	let compareA = $state(urlPeriod('ca_de', 'ca_ate') ?? seedA());
	let compareB = $state(urlPeriod('cb_de', 'cb_ate') ?? seedB());
	let mapMode = $state<string>('pontos');

	/**
	 * A comparação entra na URL quando o leitor ENTRA no modo comparar, e sai
	 * quando ele sai.
	 *
	 * Escrever já na montagem encheria a query string de quem nunca abre a
	 * comparação; nunca escrever deixaria o link incompleto justo para quem está
	 * comparando — que é exatamente quem quer mandar o link.
	 */
	$effect(() => {
		if (mapMode === 'comparar') writeCompareToUrl(compareA, compareB);
		else writeCompareToUrl(null, null);
	});

	/** Espelha a comparação na URL, do mesmo jeito que os filtros. */
	function writeCompareToUrl(a: typeof compareA, b: typeof compareB) {
		const next = new URLSearchParams(page.url.searchParams);
		for (const key of ['ca_de', 'ca_ate', 'cb_de', 'cb_ate']) next.delete(key);
		if (a) {
			next.set('ca_de', a.initialdate);
			next.set('ca_ate', a.finaldate);
		}
		if (b) {
			next.set('cb_de', b.initialdate);
			next.set('cb_ate', b.finaldate);
		}
		if (next.toString() === page.url.searchParams.toString()) return;
		goto(`?${next}`, { replaceState: true, keepFocus: true, noScroll: true });
	}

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
		<Lede {lede} stats={stats.data} />
	</section>



	<!-- Sem aria-label aqui: o próprio `Map.svelte` já é uma região nomeada, e
	     duas regiões aninhadas com o mesmo nome viram duas entradas idênticas na
	     navegação por marcos do leitor de tela. -->
	<div id="mapa" class="mt-10 scroll-mt-6">
		<!-- O mapa é dono das próprias queries e do próprio estado de erro, então
		     uma falha de WebGL ou de chunk fica contida aqui (spec 02-map AC-14).
		     `urlMode` vence o localStorage (AC-9). -->
		<Map
			params={params}
			urlMode={page.url.searchParams.get('mapa')}
			theme={mapTheme.value}
			mapThemePref={mapTheme.pref}
			onMapThemeChange={(pref) => mapTheme.set(pref)}
			rangeStart={filters.value.dateRange.start}
			rangeEnd={filters.value.dateRange.end}
			styleUrl={mapTheme.styleUrl}
			mapStyle={mapTheme.style}
			onMapStyleChange={(key) => mapTheme.setStyle(key)}
			{focusNeighborhood}
			focus={focusPoint}
			{highlightId}
			{compareA}
			{compareB}
			onModeChange={(mode) => (mapMode = mode)}
			onCompareChange={(a, b) => {
				compareA = a;
				compareB = b;
				writeCompareToUrl(a, b);
			}}
		/>
	</div>

	<!-- ── Controles — abaixo do achado, nunca acima (spec 00-shell AC-1) ── -->

	<!-- Uma barra só, que gruda no topo a partir daqui e acompanha o leitor pelo
	     resto da página. Ver a nota em FilterDock.svelte para por que `sticky` e
	     não `fixed`. -->
	<!-- Sentinela do dock: fica logo acima dele para detectar o estado "grudado". -->
	<div id="cz-dock-anchor" aria-hidden="true"></div>

	<FilterDock
		anchorId="cz-dock-anchor"
		filters={filters.value}
		onChange={(next) => filters.set(next)}
		types={filterOptions.data?.types ?? []}
		typesLoading={filterOptions.isLoading}
	/>

	<!-- ── Camada 2 — jornalista: as figuras que sustentam a frase ──────── -->

	<section aria-label="Figuras" class="section mt-14">
		<h2 class="eyebrow">Leituras do período</h2>
		<div class="mt-6">
			<Figures
				{params}
				theme={theme.value}
				selectedTypes={filters.value.incidentTypes}
				onSelectNeighborhood={(name) => {
					// Objeto novo a cada clique: pedir o mesmo bairro de novo é um
					// pedido novo e tem que voar de novo (spec 02-map AC-12).
					focusNeighborhood = { name };
					document.getElementById('mapa')?.scrollIntoView({
						behavior: prefersReducedMotion() ? 'auto' : 'smooth',
						block: 'start'
					});
				}}
				onToggleType={(type) =>
					filters.set({
						...filters.value,
						incidentTypes: toggleType(filters.value.incidentTypes, type)
					})}
			/>
		</div>
	</section>

	<!-- ── Camada 3 — analista: a tabela, e a proveniência ──────────────── -->

	<!-- A tabela voltou para a superfície principal a pedido (revisão da ADR-010).
	     Os controles de filtro aparecem AQUI de novo, com o mesmo estado dos de
	     cima: mudar o recorte para reler a tabela não pode exigir rolar a página
	     inteira de volta. Não é duplicação de estado — são duas vistas do mesmo
	     `filters`, então mexer num reflete no outro na hora. -->
	<section aria-label="Ocorrências" class="section mt-14">
		<h2 class="eyebrow">Ocorrências</h2>

		<div class="mt-5">
			<TableSection
				filters={filters.value}
				onFocusMap={(incident) => {
					focusPoint = { lng: incident.longitude, lat: incident.latitude };
					highlightId = incident.id;
					document.getElementById('mapa')?.scrollIntoView({
						behavior: prefersReducedMotion() ? 'auto' : 'smooth',
						block: 'start'
					});
				}}
			/>
		</div>
	</section>

	<!-- ── Procedência ──────────────────────────────────────────────────── -->

	<footer class="section mt-16">
		<h2 class="eyebrow">Procedência</h2>
		<div class="mt-3">
			<Provenance />
		</div>
	</footer>
</main>
