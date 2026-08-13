<script lang="ts">
	/**
	 * O único lugar que decide o que uma figura desenha quando não há dado.
	 *
	 * Nenhuma figura inventa o próprio tratamento de estado: todas embrulham o
	 * corpo aqui e passam o `state` que veio de `resolveDataState`
	 * (`lib/data/dataState.ts`, puro e já testado).
	 *
	 * Duas regras, as duas da spec 04-figures:
	 *
	 * - **Nunca desenhar zero como se fosse dado** (AC-10). Erro não é "zero
	 *   ocorrências"; desatualizado também não. Cada estado tem sua frase, e
	 *   nenhum deles renderiza número nenhum.
	 * - **Altura reservada desde o primeiro paint** (AC-11). O `min-height` está
	 *   no mesmo container nos quatro estados e no estado pronto, então a chegada
	 *   do dado não empurra a página.
	 */
	import type { Snippet } from 'svelte';
	import type { DataStateKind } from '$lib/data/dataState';
	import { STATUS, type Mode } from '$lib/viz/colors';

	interface Props {
		state: DataStateKind;
		/** Altura reservada, em px. A mesma com e sem dado (AC-11). */
		height: number;
		theme?: Mode;
		children: Snippet;
	}

	let { state, height, theme = 'light', children }: Props = $props();

	// Sem número em nenhuma delas: um "0" aqui seria uma afirmação falsa.
	const MESSAGES: Record<Exclude<DataStateKind, 'ready'>, string> = {
		loading: 'Carregando…',
		error: 'Não foi possível carregar estes números.',
		stale: 'Dados desatualizados — a figura fica em branco até a base atualizar.',
		empty: 'Nenhuma ocorrência no recorte.'
	};

	// Cor de estado nunca vem sozinha (ADR-004): sempre com o símbolo e a frase.
	const marks = $derived<Record<Exclude<DataStateKind, 'ready'>, { symbol: string; color?: string }>>(
		{
			loading: { symbol: '' },
			error: { symbol: '⚠', color: STATUS[theme].error },
			stale: { symbol: '⚠', color: STATUS[theme].stale },
			empty: { symbol: '—' }
		}
	);
</script>

<div style:min-height="{height}px" class="flex flex-col justify-center">
	{#if state === 'ready'}
		{@render children()}
	{:else}
		<p
			class="flex items-center justify-center gap-2 px-4 text-center text-sm text-ink-muted"
			role="status"
			aria-live="polite"
		>
			{#if marks[state].symbol}
				<span aria-hidden="true" style:color={marks[state].color}>{marks[state].symbol}</span>
			{/if}
			<span>{MESSAGES[state]}</span>
		</p>
	{/if}
</div>
