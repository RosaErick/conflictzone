<script lang="ts">
	/**
	 * O dock de filtros: uma barra que se revela ao passar do mapa e daí em diante
	 * fica **sempre** na tela.
	 *
	 * ## Por que `fixed` revelado, e não `sticky`
	 *
	 * `sticky` funciona, mas tem um buraco de UX que a medição não pega: a barra
	 * só passa a existir depois que o leitor rola *até ela*. Quem está no mapa não
	 * a tem; quem volta para o topo a perde. E, por ocupar o lugar dela no fluxo,
	 * ainda abre um vão no layout.
	 *
	 * `fixed` + revelação resolve os dois: a barra nasce escondida enquanto o
	 * leitor está no lede, e a partir dali fica colada no topo até o fim da
	 * página — inclusive enquanto ele explora o mapa.
	 *
	 * **Isso não quebra o AC-1 da spec `00-shell`**, que fala de *ordem do
	 * documento*: a marcação do dock continua vindo depois do mapa, e é isso que
	 * o critério exige. `fixed` muda onde a barra é pintada, não onde ela está no
	 * documento — e o espírito do critério (o achado antes do controle) fica
	 * intacto justamente porque ela nasce escondida.
	 *
	 * A revelação usa `IntersectionObserver` sobre uma âncora de altura zero, não
	 * um listener de `scroll`: o observer não roda a cada quadro de rolagem.
	 *
	 * ## Uma barra só
	 *
	 * Antes os controles apareciam duas vezes (abaixo do mapa e acima da tabela).
	 * Duas vistas do mesmo estado funcionam, mas dobram o ruído e a área de erro.
	 *
	 * ## Compacto por decisão
	 *
	 * O período fica sempre visível (é o mais trocado) e os outros quatro entram
	 * numa revelação. A barra ocupa **uma linha**: flutuando sobre o conteúdo,
	 * uma barra de três linhas cobriria justamente o que se está lendo.
	 */
	import DateRange from './DateRange.svelte';
	import Filters, { activeCount } from './Filters.svelte';
	import { defaultFilters, type FilterState } from '$lib/data/filters';
	import { prefersReducedMotion } from './map/mapState';

	interface Props {
		/**
		 * Id do elemento que dispara a revelação. A barra aparece quando ele sai
		 * por cima da janela. Fica logo abaixo do **lede**, e não do mapa: assim
		 * quem está explorando o mapa já tem o controle na mão, e o achado
		 * continua sendo a primeira coisa lida.
		 */
		anchorId?: string;
		filters: FilterState;
		onChange: (next: FilterState) => void;
		types: string[];
		typesLoading?: boolean;
	}

	let { anchorId, filters, onChange, types, typesLoading = false }: Props = $props();

	let open = $state(false);
	let shown = $state(false);
	let anchor: HTMLDivElement | undefined = $state();

	const count = $derived(activeCount(filters));

	$effect(() => {
		const target = (anchorId && document.getElementById(anchorId)) || anchor;
		if (!target) return;
		// A barra aparece quando a âncora sai por CIMA da janela. `rootMargin`
		// negativo no topo faz a troca acontecer um pouco antes, para a barra não
		// piscar exatamente na fronteira.
		const observer = new IntersectionObserver(
			([entry]) => {
				shown = !entry.isIntersecting && entry.boundingClientRect.top < 0;
			},
			{ rootMargin: '-8px 0px 0px 0px', threshold: 0 }
		);
		observer.observe(target);
		return () => observer.disconnect();
	});

	// Fechar a revelação ao esconder a barra evita reaparecer com o painel aberto.
	$effect(() => {
		if (!shown) open = false;
	});
</script>

<!-- Âncora de reserva: usada quando a rota não informa `anchorId`. Altura zero,
     sem conteúdo — não empurra nada. -->
<div bind:this={anchor} aria-hidden="true"></div>

<div
	class="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 sm:px-6"
	style:transition={prefersReducedMotion() ? 'none' : 'opacity 180ms ease, transform 180ms ease'}
	style:opacity={shown ? '1' : '0'}
	style:transform={shown ? 'translateY(0.5rem)' : 'translateY(-0.75rem)'}
	style:visibility={shown ? 'visible' : 'hidden'}
>
	<div
		class="pointer-events-auto mx-auto max-w-6xl border border-rule bg-surface px-3 py-2.5"
		style:border-radius="var(--radius-md)"
		style:box-shadow="0 1px 2px rgb(0 0 0 / 0.05), 0 10px 28px -14px rgb(0 0 0 / 0.28)"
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
					style:transition={prefersReducedMotion() ? 'none' : 'transform 160ms ease'}
				>
					<path d="m6 9 6 6 6-6" />
				</svg>
			</button>

			{#if count > 0}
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
