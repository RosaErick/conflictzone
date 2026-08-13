<script lang="ts">
	/**
	 * O lede: a frase que a página afirma antes de qualquer visual (ADR-001).
	 *
	 * Componente burro por contrato — nenhuma decisão editorial aqui. Quem
	 * decide o que afirmar e quando calar é `buildLede()` (lib/data/lede.ts);
	 * aqui só entram tipografia e gramática PT-BR (singular/plural).
	 * `null` ⇒ não renderiza nada. Silêncio é ausência, não um aviso.
	 */
	import type { Lede } from '$lib/data/lede';

	let { lede }: { lede: Lede | null } = $props();

	const nf = new Intl.NumberFormat('pt-BR');

	// "1 ocorrência" vs "412 ocorrências".
	const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
</script>

{#if lede}
	<p
		class="max-w-[46ch] font-serif text-2xl leading-snug text-ink first-letter:uppercase sm:text-[1.75rem] dark:text-ink-dark"
	>
		<span class="text-ink-muted dark:text-ink-muted-dark">{lede.magnitude.periodLabel}</span>:
		{#if lede.empty}
			nenhuma ocorrência registrada no recorte.
		{:else}
			<strong class="figure font-semibold">{nf.format(lede.magnitude.count)}</strong>
			{plural(lede.magnitude.count, 'ocorrência', 'ocorrências')} no Rio de Janeiro{#if lede.variation},
				<strong class="figure font-semibold">{lede.variation.percent}%</strong>
				{lede.variation.direction} do período anterior{/if}.
			{#if lede.concentration}
				<strong class="font-semibold">{lede.concentration.neighborhood}</strong>
				concentra
				<strong class="figure font-semibold"
					>{Math.round(lede.concentration.share * 100)}%</strong
				> do total.
			{/if}
		{/if}
	</p>
{/if}
