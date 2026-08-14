<!--
  Legenda do mapa.

  AC-5: cada linha vem de `layers.ts` / `choropleth.ts`, que por sua vez leem
  `lib/viz/colors.ts` — as mesmas constantes que pintam a camada. Não há hex
  escrito aqui, então amostra e camada não têm como divergir.
-->
<script lang="ts">
	import type { Mode } from '$lib/viz/colors';
	import { choroplethLegend } from '$lib/map/choropleth';
	import { clusterLegend, densityLegendRows, severityLegend } from './layers';
	import type { DisplayMode } from './mapState';

	interface Props {
		mode: DisplayMode;
		theme?: Mode;
	}

	let { mode, theme = 'light' }: Props = $props();
</script>

{#snippet swatch(color: string, opacity = 1, dashed = false)}
	<span
		class="inline-block size-3 shrink-0 border"
		style:background-color={color}
		style:opacity
		style:border-style={dashed ? 'dashed' : 'solid'}
		style:border-color="currentColor"
		aria-hidden="true"
	></span>
{/snippet}

<!-- A legenda repete a FORMA da marca, não só a cor: hexágono para agrupamento,
     quadrado sólido para ocorrência individual. Uma legenda que
     mostra dois quadradinhos iguais para duas marcas diferentes é uma legenda
     que mente — e era exatamente a confusão relatada. -->
{#snippet hexSwatch(color: string)}
	<svg width="15" height="14" viewBox="0 0 30 28" aria-hidden="true" class="shrink-0">
		<!-- Mesmo hexágono de topo plano que o mapa desenha. -->
		<polygon
			points="22.5,1.5 29,14 22.5,26.5 7.5,26.5 1,14 7.5,1.5"
			fill="var(--color-surface)"
			stroke={color}
			stroke-width="3.5"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

{#snippet squareSwatch(color: string)}
	<span
		class="inline-block size-2.5 shrink-0"
		style:background-color={color}
		style:outline="1.5px solid var(--color-surface)"
		style:outline-offset="-1.5px"
		aria-hidden="true"
	></span>
{/snippet}

{#snippet row(label: string, color: string, opacity = 1, dashed = false)}
	<li class="flex items-center gap-1.5">
		{@render swatch(color, opacity, dashed)}
		<span>{label}</span>
	</li>
{/snippet}

{#snippet hexRow(label: string, color: string)}
	<li class="flex items-center gap-1.5">
		{@render hexSwatch(color)}
		<span>{label}</span>
	</li>
{/snippet}

{#snippet squareRow(label: string, color: string)}
	<li class="flex items-center gap-1.5">
		{@render squareSwatch(color)}
		<span>{label}</span>
	</li>
{/snippet}

<div class="mt-3 space-y-2 text-xs text-ink-muted dark:text-ink-muted-dark">
	{#if mode === 'heatmap'}
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span class="text-ink dark:text-ink-dark">Densidade de ocorrências</span>
			<ul class="flex flex-wrap items-center gap-x-3 gap-y-1">
				{#each densityLegendRows(theme) as item (item.label)}
					{@render row(item.label, item.color)}
				{/each}
			</ul>
		</div>
	{:else if mode === 'coropletico'}
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span class="text-ink dark:text-ink-dark">Ocorrências por bairro</span>
			<ul class="flex flex-wrap items-center gap-x-3 gap-y-1">
				{#each choroplethLegend(theme) as item (item.label)}
					{@render row(item.label, item.color, item.opacity, item.dashed)}
				{/each}
			</ul>
		</div>
	{:else}
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span class="text-ink dark:text-ink-dark">Agrupamentos <span class="text-ink-faint">(hexágono)</span></span>
			<ul class="flex flex-wrap items-center gap-x-3 gap-y-1">
				{#each clusterLegend(theme) as item (item.label)}
					{@render hexRow(item.label, item.color)}
				{/each}
			</ul>
		</div>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span class="text-ink dark:text-ink-dark">Ocorrência individual <span class="text-ink-faint">(quadrado)</span></span>
			<ul class="flex flex-wrap items-center gap-x-3 gap-y-1">
				{#each severityLegend(theme) as item (item.label)}
					{@render squareRow(item.label, item.color)}
				{/each}
			</ul>
		</div>
	{/if}
</div>
