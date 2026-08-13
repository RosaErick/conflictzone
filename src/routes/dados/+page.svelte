<script lang="ts">
	// Camada 3 — analista. A tabela vive aqui e não na superfície principal:
	// era a maior fonte de "cara de dashboard" na página inicial do app anterior
	// (docs/decisions.md ADR-010).
</script>

<svelte:head><title>Dados — Conflict Zone</title></svelte:head>

<main class="mx-auto max-w-6xl px-6 py-10">
	<h1 class="font-serif text-2xl">Dados</h1>
	<p class="text-ink-muted mt-2">
		Ocorrências do recorte selecionado, paginadas e ordenáveis. Export em CSV e JSON.
	</p>

	<section class="panel mt-8" aria-label="Tabela de ocorrências">
		<!-- slot: tabela paginada + ordenação server-side + export -->
	</section>
</main>
