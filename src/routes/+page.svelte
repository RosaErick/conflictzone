<script lang="ts">
	import Provenance from '$lib/components/Provenance.svelte';
	import { createFilterState } from '$lib/state/filters.svelte';

	// The vertical order below IS the argument (docs/decisions.md ADR-001):
	// resident → journalist → analyst, descending. It is expressed as document
	// order on purpose — no CSS reordering — so reading this file is reading the
	// page. Do not hoist the controls back above the finding; that is the console
	// convention this project deliberately left behind (spec 00-shell AC-1).
	const filters = createFilterState();
</script>

<main class="mx-auto max-w-6xl px-6 py-10">
	<!-- ── Camada 1 — morador: o achado, depois o mapa ──────────────────── -->

	<section aria-label="Resumo do período">
		<!-- slot: <Lede /> — spec 01-lede -->
	</section>

	<section aria-label="Mapa de ocorrências" class="mt-8">
		<!-- slot: <Map /> — spec 02-map -->
	</section>

	<!-- ── Controles — abaixo do achado, nunca acima ────────────────────── -->

	<section aria-label="Filtros" class="panel mt-10">
		<!-- slot: <DateRange /> — spec 03-datepicker — + demais filtros -->
	</section>

	<!-- ── Camada 2 — jornalista: as figuras que sustentam a frase ──────── -->

	<section aria-label="Figuras" class="panel mt-10">
		<!-- slots: tendência, concentração por bairro, hora × dia -->
	</section>

	<!-- ── Camada 3 — analista: proveniência e a saída para os dados ────── -->

	<footer class="panel mt-12">
		<Provenance />
	</footer>
</main>
