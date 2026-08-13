<script lang="ts">
	/**
	 * Export do recorte exibido — spec 05-dados AC-16/AC-17.
	 *
	 * `<details>/<summary>` (ADR-006), o mesmo caminho nativo já usado no
	 * multi-select de tipos em `Filters.svelte`. `exportToCSV`/`exportToJSON` já
	 * existem e são testados em `lib/data/filters.ts` — não há segunda
	 * implementação de serialização aqui.
	 *
	 * As linhas chegam prontas do `+page.svelte`: são as **mesmas** que a tabela
	 * desenha (`visibleRows`, AC-16). O componente não filtra nada.
	 */
	import { exportToCSV, exportToJSON } from '$lib/data/filters';
	import { canExport } from '$lib/data/table';
	import type { Incident } from '$lib/data/ui-types';

	interface Props {
		rows: Incident[];
	}

	let { rows }: Props = $props();

	let details: HTMLDetailsElement | null = $state(null);

	const enabled = $derived(canExport(rows));

	function run(exporter: (rows: Incident[]) => void) {
		exporter(rows);
		if (details) details.open = false;
	}
</script>

<details bind:this={details} class="relative">
	<summary
		class="border-rule text-ink cursor-pointer list-none rounded-sm border px-3 py-1.5 text-sm
		{enabled ? '' : 'text-ink-faint pointer-events-none opacity-50'}"
		aria-disabled={!enabled}
	>
		Exportar
	</summary>
	<div class="border-rule bg-surface absolute right-0 z-10 mt-1 w-44 border p-1">
		<button
			type="button"
			class="hover:bg-surface-sunk text-ink block w-full cursor-pointer border-0 bg-transparent px-2 py-1.5 text-left text-sm"
			onclick={() => run(exportToCSV)}
		>
			CSV
		</button>
		<button
			type="button"
			class="hover:bg-surface-sunk text-ink block w-full cursor-pointer border-0 bg-transparent px-2 py-1.5 text-left text-sm"
			onclick={() => run(exportToJSON)}
		>
			JSON
		</button>
	</div>
</details>
