<!--
  Legenda do mapa.

  AC-5: cada linha vem de `layers.ts` / `choropleth.ts`, que por sua vez leem
  `lib/viz/colors.ts` — as mesmas constantes que pintam a camada. Não há hex
  escrito aqui, então amostra e camada não têm como divergir.
-->
<script lang="ts">
	import type { Mode } from '$lib/viz/colors';
	import { choroplethLegend } from '$lib/map/choropleth';
	import { clusterLegend, densityLegendRows, severityLegend, SEVERITIES, type Severity } from './layers';
	import { FAMILIES, FAMILY_LABELS, type OccurrenceFamily } from '$lib/data/occurrenceFamily';
	import { INK } from '$lib/viz/colors';
	import type { DisplayMode } from './mapState';

	interface Props {
		/** Gravidades acesas. Vazio ou completo = todas. */
		activeSeverities?: ReadonlySet<Severity>;
		/** Clicar numa entrada da legenda liga/desliga aquela gravidade no mapa. */
		onToggleSeverity?: (severity: Severity) => void;
		mode: DisplayMode;
		theme?: Mode;
	}

	let {
		mode,
		theme = 'light',
		activeSeverities,
		onToggleSeverity
	}: Props = $props();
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

<!-- As silhuetas das cinco famílias, nas mesmas formas que o mapa desenha.
     Desenhadas em SVG aqui e em canvas lá — se uma mudar, a outra tem que
     mudar junto (viz/icons.ts). -->
{#snippet familySwatch(family: OccurrenceFamily, color: string)}
	<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" class="shrink-0">
		{#if family === 'policia'}
			<path d="M12 2.5 20 6v6c0 5-3.4 8.3-8 9.5C7.4 20.3 4 17 4 12V6z" fill={color} stroke="var(--color-surface)" stroke-width="2" stroke-linejoin="round" />
		{:else if family === 'confronto'}
			<path d="M5 5 19 19M19 5 5 19" stroke={color} stroke-width="5" stroke-linecap="round" />
		{:else if family === 'roubo'}
			<path d="M4 8h9v11H4z" fill={color} stroke="var(--color-surface)" stroke-width="2" stroke-linejoin="round" />
			<path d="M14 10h6M17 6.5 20.5 10 17 13.5" stroke={color} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none" />
		{:else if family === 'balaPerdida'}
			<path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" stroke={color} stroke-width="3.5" stroke-linecap="round" />
		{:else}
			<circle cx="12" cy="12" r="8" fill={color} stroke="var(--color-surface)" stroke-width="2" />
		{/if}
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

<!-- A entrada de gravidade é um BOTÃO: clicar liga/desliga aquela gravidade no
     mapa. Legenda que filtra é o controle mais barato que existe — o leitor já
     está olhando para ela quando decide "quero ver só os com mortes". -->
{#snippet squareRow(label: string, color: string, severity?: Severity)}
	{@const on = !severity || !activeSeverities || activeSeverities.size === 0 || activeSeverities.has(severity)}
	<li>
		{#if severity && onToggleSeverity}
			<button
				type="button"
				class="flex cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent px-1 py-0.5 transition-opacity hover:bg-surface-sunk"
				style:opacity={on ? '1' : '0.4'}
				aria-pressed={on}
				title={on ? `Ocultar: ${label}` : `Mostrar: ${label}`}
				onclick={() => onToggleSeverity(severity)}
			>
				{@render squareSwatch(color)}
				<span class:line-through={!on}>{label}</span>
			</button>
		{:else}
			<span class="flex items-center gap-1.5 px-1 py-0.5">
				{@render squareSwatch(color)}
				<span>{label}</span>
			</span>
		{/if}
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
	{:else if mode === 'comparar'}
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span class="text-ink dark:text-ink-dark">Densidade nos dois períodos</span>
			<ul class="flex flex-wrap items-center gap-x-3 gap-y-1">
				{#each densityLegendRows(theme) as item (item.label)}
					{@render row(item.label, item.color)}
				{/each}
			</ul>
		</div>
		<p class="text-ink-faint">
			A mesma escala nos dois lados — é o que permite comparar intensidade. Arraste
			o divisor, ou use as setas do teclado com ele em foco.
		</p>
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
		<!-- Duas legendas pequenas, não uma de quinze entradas: a FORMA diz o que
		     houve, a COR diz quão grave. Foi por isso que 18 tipos viraram 5
		     famílias — 18 ícones ninguém decodifica. -->
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span class="text-ink dark:text-ink-dark">O que houve</span>
			<ul class="flex flex-wrap items-center gap-x-3 gap-y-1">
				{#each FAMILIES as family (family)}
					<li class="flex items-center gap-1.5">
						{@render familySwatch(family, INK[theme])}
						<span>{FAMILY_LABELS[family]}</span>
					</li>
				{/each}
			</ul>
		</div>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span class="text-ink dark:text-ink-dark">Gravidade <span class="text-ink-faint">(cor)</span></span>
			<ul class="flex flex-wrap items-center gap-x-3 gap-y-1">
				{#each severityLegend(theme) as item, i (item.label)}
					{@render squareRow(item.label, item.color, SEVERITIES[i])}
				{/each}
			</ul>
		</div>
	{/if}
</div>
