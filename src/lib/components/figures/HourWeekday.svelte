<script lang="ts">
	/**
	 * Quando acontecem — matriz 7 × 24 (dia da semana × hora do dia).
	 *
	 * **CSS grid puro, sem biblioteca de gráfico.** O `TemporalHeatmap` do app
	 * React já provava que dá; um plot do Observable para desenhar uma grade de
	 * 168 retângulos seria dependência sem contrapartida (ADR-006).
	 *
	 * A agregação é `aggregateHourWeekday` e a cor de célula é `heatmapCellColor`
	 * — as duas já existiam e já eram testadas. A legenda pinta chamando a
	 * **mesma** função das células, com o valor representativo de cada balde, de
	 * modo que amostra e célula não têm como divergir (AC-6).
	 *
	 * ⚠️ **Esta figura é amostra, não total** (AC-7). Nenhum endpoint agrega por
	 * hora, então ela conta o fetch capado em `take=2000`. Um gráfico que parece
	 * o total e é amostra é uma afirmação falsa em forma de figura — por isso a
	 * nota é visível e fica fora do `<details>`. Não remova por poluir o layout;
	 * o caminho de upgrade é um endpoint de agregação por hora na API.
	 */
	import FigureState from './FigureState.svelte';
	import { aggregateHourWeekday, HOURS, WEEKDAY_LABELS } from '$lib/data/heatmap';
	import { densityLegend, heatmapCellColor, type Mode } from '$lib/viz/colors';
	import { formatCount, pluralOccurrences } from '$lib/viz/plot';
	import type { Incident } from '$lib/data/ui-types';
	import type { DataStateKind } from '$lib/data/dataState';

	interface Props {
		/** As ocorrências já carregadas — o lote capado, não o dataset. */
		incidents: Incident[];
		state: DataStateKind;
		theme?: Mode;
		/** Teto do lote (`take`), para a nota dizer de onde vem o número. */
		cap: number;
	}

	let { incidents, state, theme = 'light', cap }: Props = $props();

	const result = $derived(aggregateHourWeekday(incidents));

	// Altura reservada: 7 linhas de célula + eixo de horas. Constante — AC-11.
	const CELL_HEIGHT = 16;
	const HEIGHT = WEEKDAY_LABELS.length * (CELL_HEIGHT + 4) + 28;

	// Um tick a cada três horas: 24 rótulos não cabem.
	const HOUR_TICKS = new Set([0, 3, 6, 9, 12, 15, 18, 21]);

	// 24 colunas iguais. Inline porque a escala de colunas do Tailwind para em 12.
	const HOUR_GRID = 'display:grid;grid-template-columns:repeat(24,minmax(0,1fr));';

	/**
	 * Legenda exata: para cada um dos 5 baldes, o valor representativo é o topo
	 * da faixa (max × (i+1)/5), e a cor sai de `heatmapCellColor` — a mesma
	 * função que pinta as células (AC-6).
	 */
	const legend = $derived(
		densityLegend(theme).map((row, i) => ({
			label: row.label,
			color: heatmapCellColor((Math.max(1, result.max) * (i + 1)) / 5, Math.max(1, result.max), theme)
		}))
	);

	const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}h`;
</script>

<figure class="m-0">
	<figcaption class="mb-3">
		<h3 class="text-base font-semibold text-ink">Quando acontecem</h3>
		<p class="text-sm text-ink-muted">
			Concentração por hora do dia e dia da semana.
		</p>
	</figcaption>

	<FigureState {state} {theme} height={HEIGHT}>
		<div class="overflow-x-auto">
			<div class="min-w-[560px]">
				{#each WEEKDAY_LABELS as label, weekday (label)}
					<div class="flex items-center gap-1">
						<span class="w-8 shrink-0 text-right text-[10px] text-ink-faint">{label}</span>
						<div class="flex-1 gap-1" style={HOUR_GRID}>
							{#each HOURS as hour (hour)}
								{@const count = result.grid[weekday][hour]}
								<!-- AC-9: o valor e o rótulo da célula no hover, sem transição. -->
								<div
									class="rounded-sm border border-rule/40"
									style:height="{CELL_HEIGHT}px"
									style:background-color={heatmapCellColor(count, result.max, theme)}
									title="{label}, {hourLabel(hour)} — {formatCount(count)} {pluralOccurrences(
										count
									)}"
								></div>
							{/each}
						</div>
					</div>
				{/each}

				<!-- Eixo de horas, alinhado sob as células (deslocado pela coluna de rótulo). -->
				<div class="mt-1 flex items-center gap-1">
					<span class="w-8 shrink-0" aria-hidden="true"></span>
					<div class="flex-1 gap-1" style={HOUR_GRID}>
						{#each HOURS as hour (hour)}
							<span class="figure text-center text-[10px] text-ink-faint">
								{HOUR_TICKS.has(hour) ? hour : ''}
							</span>
						{/each}
					</div>
				</div>
			</div>
		</div>

		<ul class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-ink-muted">
			{#each legend as row (row.label)}
				<li class="flex items-center gap-1">
					<span
						class="inline-block size-2.5 shrink-0 border border-rule"
						style:background-color={row.color}
						aria-hidden="true"
					></span>
					<span>{row.label}</span>
				</li>
			{/each}
		</ul>

		<!-- AC-7: o teto do dado, dito na figura. -->
		<p class="mt-2 text-xs text-ink-faint">
			Amostra de {formatCount(result.total)}
			{pluralOccurrences(result.total)} do período — o limite por requisição é {formatCount(cap)}.
			Não é o total do recorte: leia a forma da grade, não os números absolutos.
		</p>

		<!-- AC-12: os mesmos números sem depender de cor. -->
		<details class="mt-2 text-sm">
			<summary class="cursor-pointer text-ink-muted">Ver os números</summary>
			<div class="mt-2 overflow-x-auto">
				<table class="figure w-full text-left text-[10px]">
					<caption class="sr-only">Ocorrências por dia da semana e hora do dia</caption>
					<thead class="text-ink-muted">
						<tr class="border-b border-rule">
							<th scope="col" class="py-1 pr-2 font-medium">Dia</th>
							{#each HOURS as hour (hour)}
								<th scope="col" class="py-1 pr-1 text-right font-medium">{hour}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each WEEKDAY_LABELS as label, weekday (label)}
							<tr class="border-b border-rule/60">
								<th scope="row" class="py-1 pr-2 font-normal text-ink-muted">{label}</th>
								{#each HOURS as hour (hour)}
									<td class="py-1 pr-1 text-right text-ink">{result.grid[weekday][hour]}</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
	</FigureState>
</figure>
