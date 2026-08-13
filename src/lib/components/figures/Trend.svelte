<script lang="ts">
	/**
	 * A tendência — **small multiples**, não um gráfico de três linhas.
	 *
	 * Três painéis empilhados, cada um com **uma** medida: eixo x compartilhado
	 * (mesmo domínio de buckets, mesma margem esquerda, alinhados opticamente) e
	 * escala y própria por painel.
	 *
	 * Por que não três linhas num eixo só (o que o app anterior fazia):
	 * incidentes vêm em centenas e fatalidades em dezenas, então a série de
	 * fatalidades vira uma linha achatada rente ao zero — presente no gráfico,
	 * ilegível na prática. Eixo duplo é pior: duas escalas no mesmo desenho fazem
	 * o leitor comparar coisas que não são comparáveis. Ver spec 04-figures
	 * (AC-1, AC-2) antes de "consertar" isto de volta.
	 *
	 * Ganho de tabela: cada painel virou série única, então nenhum precisa de
	 * legenda (AC-3) — o título do painel nomeia a medida.
	 *
	 * Componente burro: não busca nada. Quem busca é `Figures.svelte`.
	 */
	import FigureState from './FigureState.svelte';
	import {
		plotAttach,
		trendHeight,
		trendPanelOptions,
		trendPanels,
		formatCount
	} from '$lib/viz/plot';
	import { granularityNoun, type Granularity, type TrendPoint } from '$lib/data/timeseries';
	import type { DataStateKind } from '$lib/data/dataState';
	import type { Mode } from '$lib/viz/colors';

	interface Props {
		points: TrendPoint[];
		granularity: Granularity;
		state: DataStateKind;
		theme?: Mode;
	}

	let { points, granularity, state, theme = 'light' }: Props = $props();

	const panels = $derived(trendPanels(points, theme));
	const last = $derived(panels.length - 1);
</script>

<figure class="m-0">
	<figcaption class="mb-3">
		<h3 class="text-base font-semibold text-ink">Ao longo do tempo</h3>
		<p class="text-sm text-ink-muted">
			Ocorrências, mortos e feridos por {granularityNoun[granularity]}. Cada painel tem a sua
			própria escala vertical — as alturas não se comparam entre painéis.
		</p>
	</figcaption>

	<FigureState {state} {theme} height={trendHeight()}>
		{#each panels as panel, i (panel.measure)}
			<div class:mt-1={i > 0}>
				<!-- Rótulo direto da medida: é o que substitui a legenda (AC-3). -->
				<p class="flex items-baseline gap-2 text-xs text-ink">
					<span
						class="inline-block size-2 shrink-0 translate-y-px"
						style:background-color={panel.color}
						aria-hidden="true"
					></span>
					<span class="font-medium">{panel.title}</span>
					<span class="figure text-ink-faint">{formatCount(panel.total)} no período</span>
				</p>
				<div
					{@attach plotAttach((width) =>
						trendPanelOptions(panels[i], { mode: theme, width, showAxis: i === last })
					)}
				></div>
			</div>
		{/each}

		<!-- AC-12: os mesmos números sem depender de cor nem de forma. -->
		<details class="mt-3 text-sm">
			<summary class="cursor-pointer text-ink-muted">Ver os números</summary>
			<div class="mt-2 max-h-64 overflow-y-auto">
				<table class="figure w-full text-left text-xs">
					<caption class="sr-only">
						Ocorrências, mortos e feridos por {granularityNoun[granularity]}
					</caption>
					<thead class="text-ink-muted">
						<tr class="border-b border-rule">
							<th scope="col" class="py-1 pr-2 font-medium">Período</th>
							{#each panels as panel (panel.measure)}
								<th scope="col" class="py-1 pr-2 text-right font-medium">{panel.title}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each points as point (point.key)}
							<tr class="border-b border-rule/60">
								<th scope="row" class="py-1 pr-2 font-normal text-ink-muted">{point.label}</th>
								<td class="py-1 pr-2 text-right text-ink">{formatCount(point.incidents)}</td>
								<td class="py-1 pr-2 text-right text-ink">{formatCount(point.fatalities)}</td>
								<td class="py-1 pr-2 text-right text-ink">{formatCount(point.injuries)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
	</FigureState>
</figure>
