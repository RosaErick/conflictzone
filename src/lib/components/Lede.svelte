<script lang="ts">
	/**
	 * O lede: a frase que a página afirma antes de qualquer visual (ADR-001).
	 *
	 * Componente burro por contrato — nenhuma decisão editorial aqui. Quem decide
	 * o que afirmar e quando calar é `buildLede()` (lib/data/lede.ts), e quem
	 * monta as leituras alternativas é `buildAngles()` (lib/data/ledeAngles.ts).
	 * Aqui só entram tipografia, gramática PT-BR e a rotação.
	 * `null` ⇒ não renderiza nada. Silêncio é ausência, não um aviso.
	 *
	 * ## A rotação
	 *
	 * Quando o recorte sustenta mais de uma leitura, a manchete alterna a cada
	 * 4 s. A abertura — "nos últimos 32 dias: 30 ocorrências no Rio de Janeiro" —
	 * é **a mesma em todos os ângulos**; só o complemento muda. Isso é
	 * deliberado: o número principal não pode piscar, senão o leitor perde a
	 * âncora e a página parece instável.
	 *
	 * **Clicar no lede pausa**, clicar de novo retoma. Um texto que se troca
	 * sozinho enquanto se lê é hostil; o controle tem que estar onde o olho já
	 * está, não num botão escondido.
	 *
	 * Com um ângulo só não há rotação, não há timer, e o lede não vira botão —
	 * um controle que não faz nada é pior que nenhum.
	 *
	 * `prefers-reduced-motion` desliga a alternância automática: quem pede menos
	 * movimento não quer texto trocando sozinho. Os outros ângulos continuam
	 * alcançáveis pelo clique.
	 */
	import type { Lede } from '$lib/data/lede';
	import { buildAngles, type LedeAngle } from '$lib/data/ledeAngles';
	import type { StatsResponse } from '$lib/data/api-types';
	import { prefersReducedMotion } from '$lib/components/map/mapState';

	interface Props {
		lede: Lede | null;
		/** `/stats/` do recorte — de onde saem os ângulos de vítimas e polícia. */
		stats?: StatsResponse | null;
	}

	let { lede, stats = null }: Props = $props();

	const ROTATION_MS = 4000;
	/**
	 * A troca é sequencial, não sobreposta: apaga, troca, acende. Só existe UM
	 * complemento no DOM a cada instante.
	 *
	 * Cross-fade com os dois presentes exigiria tirá-los do fluxo, e o
	 * complemento é texto **inline** no meio da frase — sobrepor faria a linha
	 * saltar de largura no meio da leitura. Apagar antes de trocar custa ~200 ms
	 * e não mexe em uma vírgula do layout.
	 */
	const FADE_OUT_MS = 220;
	const FADE_IN_MS = 300;

	const angles = $derived(buildAngles({ lede, stats }));
	const rotates = $derived(angles.length > 1);

	let index = $state(0);
	let paused = $state(false);
	/** `false` durante a troca — é o que dispara o apagar/acender. */
	let visible = $state(true);

	// Recorte novo → volta ao ângulo principal. Sem isto, trocar de filtro
	// deixaria a manchete abrindo por "12 mortes no período", que é um recorte do
	// achado e não o achado.
	$effect(() => {
		angles.length;
		index = 0;
	});

	$effect(() => {
		if (!rotates || paused) return;

		// Movimento reduzido: troca seca, sem fade. Quem pede menos movimento não
		// quer dissolvência — quer o texto trocando e pronto.
		if (prefersReducedMotion()) {
			const id = setInterval(() => {
				index = (index + 1) % angles.length;
			}, ROTATION_MS);
			return () => clearInterval(id);
		}

		let swap: ReturnType<typeof setTimeout>;
		const id = setInterval(() => {
			visible = false;
			swap = setTimeout(() => {
				index = (index + 1) % angles.length;
				visible = true;
			}, FADE_OUT_MS);
		}, ROTATION_MS);

		return () => {
			clearInterval(id);
			clearTimeout(swap);
			// Sair do ciclo com o texto apagado deixaria a frase pela metade.
			visible = true;
		};
	});

	const current = $derived<LedeAngle | undefined>(angles[index]);

	const nf = new Intl.NumberFormat('pt-BR');
	const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

	const toggle = () => (paused = !paused);
</script>

{#snippet content(l: Lede)}
		<!-- `aria-live="polite"`: a troca é anunciada sem interromper o leitor de
	     tela no meio de outra coisa. -->
	<p
		class="max-w-[46ch] font-serif text-2xl leading-snug text-ink first-letter:uppercase sm:text-[1.75rem]"
		aria-live="polite"
	>
		<span class="text-ink-muted">{l.magnitude.periodLabel}</span>:
		{#if l.empty}
			nenhuma ocorrência registrada no recorte.
		{:else}
			<strong class="figure font-semibold">{nf.format(l.magnitude.count)}</strong>
			{plural(l.magnitude.count, 'ocorrência', 'ocorrências')} no Rio de Janeiro{#if current}<!--
					--><span
						class="lede-tail"
						style:opacity={visible ? '1' : '0'}
						style:filter={visible ? 'none' : 'blur(2px)'}
						style:transition={prefersReducedMotion()
							? 'none'
							: `opacity ${visible ? FADE_IN_MS : FADE_OUT_MS}ms ease, filter ${visible ? FADE_IN_MS : FADE_OUT_MS}ms ease`}
					>{#if current.tail.kind === 'variacao'},
					<strong class="figure font-semibold">{current.tail.percent}%</strong>
					{current.tail.direction} do período anterior{:else if current.tail.kind === 'mortes'},
					<strong class="figure font-semibold">{nf.format(current.tail.count)}</strong>
					{plural(current.tail.count, 'morte', 'mortes')} no período{:else if current.tail.kind === 'feridos'},
					<strong class="figure font-semibold">{nf.format(current.tail.count)}</strong>
					{plural(current.tail.count, 'ferido', 'feridos')} no período{:else if current.tail.kind === 'policia'}, com
					polícia presente em
					<strong class="figure font-semibold">{current.tail.percent}%</strong> delas{:else if current.tail.kind === 'concentracao'}, e
					<strong class="font-semibold">{current.tail.neighborhood}</strong> concentra
					<strong class="figure font-semibold">{Math.round(current.tail.share * 100)}%</strong
					>{/if}</span>{/if}.
		{/if}
	</p>

	{#if rotates}
		<!-- Marcadores: dizem quantas leituras há e em qual se está. Discretos de
		     propósito — são orientação, não controle. -->
		<span class="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
			{#each angles as angle, i (angle.id)}
				<span
					class="h-1 rounded-full transition-all duration-300"
					style:width={i === index ? '1.25rem' : '0.375rem'}
					style:background-color={i === index
						? 'var(--color-ink-muted)'
						: 'var(--color-rule-strong)'}
				></span>
			{/each}
			{#if paused}
				<span class="ml-1.5 text-[0.6875rem] tracking-wide text-ink-faint uppercase">pausado</span>
			{/if}
		</span>
	{/if}
{/snippet}

{#if lede}
	{#if rotates}
		<!-- Botão de verdade, não `div` com `role`: teclado, foco e leitura de tela
		     saem de graça, e o linter de a11y para de reclamar com razão. -->
		<button
			type="button"
			aria-pressed={paused}
			title={paused
				? 'Retomar a alternância das leituras'
				: 'Pausar a alternância das leituras'}
			class="block w-full cursor-pointer border-0 bg-transparent p-0 text-left"
			onclick={toggle}
		>
			{@render content(lede)}
		</button>
	{:else}
		<div>{@render content(lede)}</div>
	{/if}
{/if}

<style>
	/* `inline` de propósito: o complemento faz parte da frase e tem que poder
	   quebrar linha junto com ela. `inline-block` daria transform de graça, mas
	   transformaria o trecho num bloco indivisível que estoura a medida. Por
	   isso a animação é só opacidade + desfoque, que funcionam em elemento
	   inline. */
	.lede-tail {
		display: inline;
	}
</style>
