<script lang="ts">
	/**
	 * Onde se concentra — barras horizontais por bairro, **série única**.
	 *
	 * Uma cor só para todas as barras (`SINGLE`), nunca uma escala por posição:
	 * um filtro que derruba o primeiro colocado não pode repintar quem sobrou
	 * (AC-4). O ranking já está dito pela ordem e pelo comprimento da barra;
	 * repetir isso em cor não acrescenta informação e cria uma que não existe.
	 *
	 * Sem legenda (AC-3): o eixo y nomeia o bairro e o valor está na ponta.
	 *
	 * Componente burro: quem busca é `Figures.svelte`.
	 */
	import FigureState from './FigureState.svelte';
	import { barsHeight, formatCount, type BarRow } from '$lib/viz/plot';
	import { SINGLE } from '$lib/viz/colors';
	import type { RegionData } from '$lib/data/ui-types';
	import type { DataStateKind } from '$lib/data/dataState';
	import type { Mode } from '$lib/viz/colors';

	interface Props {
		/** Já agregado por `lib/data/regions.ts` (top 8 + "Outros"). */
		rows: RegionData[];
		state: DataStateKind;
		theme?: Mode;
		/**
		 * True quando o breakdown do dataset inteiro falhou e o que se vê veio da
		 * agregação client-side sobre o fetch capado. O leitor precisa saber.
		 */
		sampled?: boolean;
		/** Tamanho da amostra, quando `sampled`. */
		sampleSize?: number;
		/**
		 * Clique num bairro → o mapa voa até ele. Sem o callback as barras ficam
		 * inertes e não se anunciam como clicáveis.
		 */
		onSelectNeighborhood?: (neighborhood: string) => void;
	}

	let {
		rows,
		state,
		theme = 'light',
		sampled = false,
		sampleSize = 0,
		onSelectNeighborhood
	}: Props = $props();

	// Altura reservada para o número máximo de linhas que a agregação produz
	// (top 8 + "Outros"), não para as linhas que vieram: com menos bairros a
	// figura fica mais folgada em vez de mudar de tamanho (AC-11).
	const MAX_ROWS = 9;

	/** Rótulo do balde de resto — não é um bairro, então não é clicável. */
	const OUTROS = 'Outros';

	const top = $derived(Math.max(1, ...rows.map((row) => row.incidents)));
	const share = (value: number) => Math.max(2, Math.round((value / top) * 100));

	// `RegionData.color` é resto do app React (tokens `--chart-N` que não existem
	// mais neste projeto). Ignorado de propósito — a cor vem de `viz/colors.ts`.
	const data = $derived<BarRow[]>(
		rows.map((row) => ({
			label: row.region,
			value: row.incidents,
			detail: `${formatCount(row.fatalities)} ${row.fatalities === 1 ? 'morto' : 'mortos'}`
		}))
	);
</script>

<figure class="m-0">
	<figcaption class="mb-3">
		<h3 class="text-base font-semibold text-ink">Onde se concentra</h3>
		<p class="text-sm text-ink-muted">
			Bairros com mais ocorrências no período.{#if onSelectNeighborhood}
				Clique para ver o bairro no mapa.{/if}
			{#if sampled}
				<span class="text-ink-faint">
					Sem resposta do agregado por bairro: estes números são de uma amostra de {formatCount(
						sampleSize
					)} ocorrências do período.
				</span>
			{/if}
		</p>
	</figcaption>

	<FigureState {state} {theme} height={barsHeight(MAX_ROWS)}>
		<!-- Barras como botões nativos, não como marca do Plot: Plot 0.6 não tem
		     handler de clique em marca, e um SVG clicável daria o clique do mouse e
		     nada mais — sem foco, sem teclado, sem leitor de tela (ADR-006). É a
		     mesma escolha já feita no `Types.svelte`. -->
		<ul class="flex flex-col gap-1">
			{#each data as row (row.label)}
				<li>
					<button
						type="button"
						class="grid w-full grid-cols-[9rem_1fr_3.5rem] items-center gap-2 rounded-sm py-0.5 text-left hover:bg-surface-sunk disabled:cursor-default"
						disabled={!onSelectNeighborhood || row.label === OUTROS}
						title={row.label === OUTROS
							? `${row.label} — ${formatCount(row.value)} ocorrências`
							: `${row.label} — ${formatCount(row.value)} ${row.value === 1 ? 'ocorrência' : 'ocorrências'}${onSelectNeighborhood ? ' (clique para ver no mapa)' : ''}`}
						onclick={() => onSelectNeighborhood?.(row.label)}
					>
						<span class="truncate text-xs text-ink">{row.label}</span>
						<span class="flex h-3 items-center">
							<span
								class="h-3 rounded-sm"
								style:width="{share(row.value)}%"
								style:background-color={SINGLE[theme]}
							></span>
						</span>
						<span class="figure text-right text-xs text-ink-muted">{formatCount(row.value)}</span>
					</button>
				</li>
			{/each}
		</ul>

		<!-- AC-12: os mesmos números sem depender de cor nem de forma. -->
		<details class="mt-2 text-sm">
			<summary class="cursor-pointer text-ink-muted">Ver os números</summary>
			<table class="figure mt-2 w-full text-left text-xs">
				<caption class="sr-only">Ocorrências e mortos por bairro</caption>
				<thead class="text-ink-muted">
					<tr class="border-b border-rule">
						<th scope="col" class="py-1 pr-2 font-medium">Bairro</th>
						<th scope="col" class="py-1 pr-2 text-right font-medium">Ocorrências</th>
						<th scope="col" class="py-1 text-right font-medium">Mortos</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as row (row.region)}
						<tr class="border-b border-rule/60">
							<th scope="row" class="py-1 pr-2 font-normal text-ink-muted">{row.region}</th>
							<td class="py-1 pr-2 text-right text-ink">{formatCount(row.incidents)}</td>
							<td class="py-1 text-right text-ink">{formatCount(row.fatalities)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</details>
	</FigureState>
</figure>
