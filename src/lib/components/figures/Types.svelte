<script module lang="ts">
	/**
	 * Alterna um tipo na seleção corrente. Pura de propósito: é o seam do AC-8 e
	 * o que o teste exercita. Quem grava isso na URL é o `createFilterState`
	 * (lib/state/filters.svelte.ts) — o componente só avisa qual tipo mudou.
	 */
	export function toggleType(current: string[], type: string): string[] {
		return current.includes(type) ? current.filter((item) => item !== type) : [...current, type];
	}
</script>

<script lang="ts">
	/**
	 * Ranking de tipos — barras clicáveis que filtram a página.
	 *
	 * **Por que não é Observable Plot.** Aqui a barra é um *controle*, não só uma
	 * marca: alterna o filtro global, tem estado (selecionado ou não) e precisa
	 * ser alcançável por teclado. Isso é `<button>` — primitivo nativo antes de
	 * biblioteca (ADR-006), do mesmo jeito que a hora × dia é CSS grid. Uma marca
	 * SVG clicável daria o clique do mouse e nada mais: nem foco, nem
	 * `aria-pressed`, nem leitura de tela.
	 *
	 * Série única, uma cor só (`SINGLE`) — a cor **não** segue o rank (AC-4). O
	 * acento marca a seleção corrente, que é o único trabalho dele (ADR-003).
	 *
	 * AC-12 sai de graça: cada linha já é texto com o número ao lado; não há uma
	 * tabela paralela a manter.
	 */
	import FigureState from './FigureState.svelte';
	import { barsHeight, formatCount, plotTheme } from '$lib/viz/plot';
	import type { TypeRankItem } from '$lib/data/typeRanking';
	import type { DataStateKind } from '$lib/data/dataState';
	import type { Mode } from '$lib/viz/colors';

	interface Props {
		rows: TypeRankItem[];
		/** Tipos atualmente no filtro global (vêm da URL). */
		selected?: string[];
		/** Alterna este tipo no filtro global. Sem callback, as barras não clicam. */
		onToggle?: (type: string) => void;
		state: DataStateKind;
		theme?: Mode;
		/** Números vindos da agregação client-side sobre o fetch capado. */
		sampled?: boolean;
		sampleSize?: number;
	}

	let {
		rows,
		selected = [],
		onToggle,
		state,
		theme = 'light',
		sampled = false,
		sampleSize = 0
	}: Props = $props();

	const MAX_ROWS = 10;

	const palette = $derived(plotTheme(theme));
	const max = $derived(rows.reduce((value, row) => Math.max(value, row.count), 0));

	const share = (count: number) => (max > 0 ? Math.max(2, (count / max) * 100) : 0);
</script>

<figure class="m-0">
	<figcaption class="mb-3">
		<h3 class="text-base font-semibold text-ink">Tipos de ocorrência</h3>
		<p class="text-sm text-ink-muted">
			{#if onToggle}
				Mais frequentes no período. Clique para filtrar a página por um tipo.
			{:else}
				Mais frequentes no período.
			{/if}
			{#if sampled}
				<span class="text-ink-faint">
					Sem resposta do agregado por tipo: estes números são de uma amostra de {formatCount(
						sampleSize
					)} ocorrências do período.
				</span>
			{/if}
		</p>
	</figcaption>

	<FigureState {state} {theme} height={barsHeight(MAX_ROWS)}>
		<ul class="flex flex-col gap-1">
			{#each rows.slice(0, MAX_ROWS) as row (row.type)}
				{@const on = selected.includes(row.type)}
				<li>
					<button
						type="button"
						class="grid w-full grid-cols-[9rem_1fr_3.5rem] items-center gap-2 rounded-sm py-0.5 text-left hover:bg-surface-sunk disabled:cursor-default"
						aria-pressed={onToggle ? on : undefined}
						disabled={!onToggle}
						title="{row.type} — {formatCount(row.count)} {row.count === 1
							? 'ocorrência'
							: 'ocorrências'}{onToggle ? (on ? ' (clique para remover o filtro)' : ' (clique para filtrar)') : ''}"
						onclick={() => onToggle?.(row.type)}
					>
						<span class="truncate text-xs text-ink" class:font-semibold={on}>{row.type}</span>
						<span class="flex h-3 items-center">
							<span
								class="h-3 rounded-sm"
								style:width="{share(row.count)}%"
								style:background-color={on ? palette.accent : palette.single}
							></span>
						</span>
						<span class="figure text-right text-xs text-ink-muted">{formatCount(row.count)}</span>
					</button>
				</li>
			{/each}
		</ul>
	</FigureState>
</figure>
