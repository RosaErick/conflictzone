<script lang="ts">
	/**
	 * O dock de filtros: uma barra que gruda no topo e segue o leitor.
	 *
	 * ## Por que `sticky` e não `fixed`
	 *
	 * `fixed` tiraria a barra do fluxo e ela flutuaria já na primeira dobra —
	 * acima do lede e do mapa. Isso quebra a spec 00-shell AC-1, que exige o
	 * achado antes do controle: uma página que abre com filtros é um console, e
	 * este projeto decidiu não ser um (ADR-001).
	 *
	 * `sticky` mantém a ordem do documento — o dock nasce no lugar dele, depois do
	 * mapa — e só passa a acompanhar quando o leitor desce. Ou seja: quem chega lê
	 * o achado; quem está trabalhando nas figuras e na tabela tem o controle
	 * sempre à mão, sem rolar de volta. É o comportamento pedido, sem abrir mão
	 * da ordem.
	 *
	 * ## Uma barra só
	 *
	 * Antes os controles apareciam duas vezes (abaixo do mapa e acima da tabela).
	 * Duas vistas do mesmo estado funcionam, mas dobram o ruído e a área de erro.
	 * Aqui é uma instância só que acompanha.
	 *
	 * ## Compacto quando grudado
	 *
	 * O período fica sempre visível (é o filtro mais trocado) e os outros quatro
	 * entram numa revelação. Assim a barra ocupa **uma linha** no estado normal:
	 * grudada no topo, uma barra que quebra em três linhas cobriria justamente o
	 * conteúdo que o leitor está tentando ler.
	 */
	import DateRange from './DateRange.svelte';
	import Filters, { activeCount } from './Filters.svelte';
	import { defaultFilters, type FilterState } from '$lib/data/filters';

	interface Props {
		filters: FilterState;
		onChange: (next: FilterState) => void;
		types: string[];
		typesLoading?: boolean;
	}

	let { filters, onChange, types, typesLoading = false }: Props = $props();

	let open = $state(false);
	const count = $derived(activeCount(filters));
	const dirty = $derived(count > 0);
</script>

<!-- `top-2` deixa um respiro entre a barra e a borda da janela, para ela ler
     como algo *sobre* a página e não como uma faixa colada nela.

     ⚠️ Este elemento tem que ser **filho direto do `<main>`**. `sticky` só viaja
     dentro do próprio pai: envolvê-lo numa `<div>` de espaçamento dá a ele um
     pai com a altura dele mesmo, e aí ele rola para fora na primeira dobra em
     vez de grudar. Por isso a margem de topo mora aqui, e não num invólucro. -->
<div class="sticky top-2 z-30 mt-10">
	<div
		class="border border-rule bg-surface px-3 py-2.5"
		style:border-radius="var(--radius-md)"
		style:box-shadow="0 1px 2px rgb(0 0 0 / 0.04), 0 8px 24px -12px rgb(0 0 0 / 0.18)"
	>
		<div class="flex flex-wrap items-center gap-2.5">
			<span class="eyebrow hidden sm:inline">Recorte</span>

			<DateRange
				value={filters.dateRange}
				onChange={(dateRange) => onChange({ ...filters, dateRange })}
			/>

			<button
				type="button"
				class="flex cursor-pointer items-center gap-1.5 rounded-sm border border-rule bg-transparent px-3 py-1.5 text-sm text-ink transition-colors hover:border-rule-strong"
				aria-expanded={open}
				aria-controls="cz-filtros"
				onclick={() => (open = !open)}
			>
				Filtros
				{#if count > 0}
					<span class="figure rounded-sm bg-surface-sunk px-1.5 text-xs text-ink-muted">{count}</span>
				{/if}
				<svg
					width="12"
					height="12"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					style:transform={open ? 'rotate(180deg)' : 'none'}
					style:transition="transform 160ms ease"
				>
					<path d="m6 9 6 6 6-6" />
				</svg>
			</button>

			{#if dirty}
				<button
					type="button"
					class="cursor-pointer border-0 bg-transparent text-sm text-ink-faint transition-colors hover:text-ink"
					onclick={() => onChange({ ...defaultFilters, dateRange: filters.dateRange })}
				>
					Limpar
				</button>
			{/if}

			<!-- Os chips ficam na mesma linha enquanto couberem: são o resumo do que
			     está aplicado, e escondê-los atrás da revelação deixaria o leitor sem
			     saber o que está filtrando. -->
			<div class="flex min-w-0 flex-1 justify-end">
				<Filters part="chips" {filters} {onChange} {types} {typesLoading} />
			</div>
		</div>

		{#if open}
			<div id="cz-filtros" class="mt-3 border-t border-rule pt-3">
				<Filters part="controls" {filters} {onChange} {types} {typesLoading} />
			</div>
		{/if}
	</div>
</div>
