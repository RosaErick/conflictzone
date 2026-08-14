<script lang="ts">
	/**
	 * O painel da comparação: escolhe os DOIS períodos e diz, em texto, o que
	 * mudou entre eles.
	 *
	 * ## Por que os dois períodos são escolhidos
	 *
	 * A versão anterior travava a comparação em "o período imediatamente
	 * anterior, de mesma duração". Isso atende um caso — "como está o mês contra
	 * o mês passado" — e nega todos os outros: julho de 2026 contra julho de
	 * 2025, este ano contra o ano passado, um mês de operação contra o seguinte.
	 * Comparação com período fixo não é comparação, é um número a mais.
	 *
	 * Os atalhos cobrem o que se pede na prática; o `<input type="date">` cobre o
	 * resto. Nativo de propósito (ADR-006) — aqui o widget não precisa de máscara
	 * nem de piso digitado, então o nativo basta e não custa dependência.
	 *
	 * ## A frase de resumo
	 *
	 * Um mapa de diferença sem número diz "mudou"; com número diz **quanto**. É a
	 * mesma disciplina do lede, e é o que faltava para a comparação comunicar.
	 */
	import {
		comparisonWarnings,
		normalizePeriod,
		periodDays,
		type ComparisonSummary
	} from '$lib/data/comparison';
	import { divergingLegend } from '$lib/viz/colors';
	import type { Mode } from '$lib/viz/colors';

	export interface Period {
		initialdate: string;
		finaldate: string;
	}

	interface Props {
		a: Period | null;
		b: Period | null;
		onChange: (a: Period | null, b: Period | null) => void;
		summary: ComparisonSummary | null;
		loading?: boolean;
		/** Alguma das duas densidades falhou. */
		failed?: boolean;
		/** Qual leitura da comparação está na tela. */
		view?: 'cortina' | 'diferenca';
		onViewChange?: (view: 'cortina' | 'diferenca') => void;
		theme?: Mode;
	}

	let {
		a,
		b,
		onChange,
		summary,
		loading = false,
		failed = false,
		view = 'cortina',
		onViewChange,
		theme = 'light'
	}: Props = $props();

	// Todo período que entra é saneado: pontas invertidas trocam, e o intervalo
	// é preso ao chão e ao teto do dataset. O `<input type="date">` é nativo e
	// aceitaria 1998 sem reclamar.
	const emit = (nextA: Period | null, nextB: Period | null) =>
		onChange(normalizePeriod(nextA), normalizePeriod(nextB));

	const warnings = $derived(comparisonWarnings(a, b));

	const iso = (d: Date) => d.toISOString().slice(0, 10);

	/** Atalhos que cobrem o que de fato se pergunta. */
	const presets = [
		{
			label: 'Mês atual vs. anterior',
			build: () => {
				const now = new Date();
				const bStart = new Date(now.getFullYear(), now.getMonth(), 1);
				const aStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
				const aEnd = new Date(now.getFullYear(), now.getMonth(), 0);
				return { a: { initialdate: iso(aStart), finaldate: iso(aEnd) }, b: { initialdate: iso(bStart), finaldate: iso(now) } };
			}
		},
		{
			label: 'Este ano vs. ano passado',
			build: () => {
				const now = new Date();
				const y = now.getFullYear();
				return {
					a: { initialdate: `${y - 1}-01-01`, finaldate: `${y - 1}-12-31` },
					b: { initialdate: `${y}-01-01`, finaldate: iso(now) }
				};
			}
		},
		{
			label: 'Mesmo mês, ano passado',
			build: () => {
				const now = new Date();
				const y = now.getFullYear();
				const m = now.getMonth();
				const bStart = new Date(y, m, 1);
				const aStart = new Date(y - 1, m, 1);
				const aEnd = new Date(y - 1, m + 1, 0);
				return { a: { initialdate: iso(aStart), finaldate: iso(aEnd) }, b: { initialdate: iso(bStart), finaldate: iso(now) } };
			}
		}
	];

	function setPart(which: 'a' | 'b', field: 'initialdate' | 'finaldate', value: string) {
		const base = which === 'a' ? a : b;
		const next = { initialdate: base?.initialdate ?? value, finaldate: base?.finaldate ?? value, [field]: value };
		emit(which === 'a' ? next : a, which === 'b' ? next : b);
	}

	const nf = new Intl.NumberFormat('pt-BR');
	const ready = $derived(Boolean(a && b));
</script>

<div class="mt-3 border-t border-rule pt-3">
	<div class="flex flex-wrap items-end gap-x-5 gap-y-3">
		<!-- Os dois períodos, nomeados pelo que significam na leitura: A é o
		     "antes", B é o "depois". Rotular como "1" e "2" deixaria o leitor
		     adivinhando qual é o quê no mapa. -->
		<fieldset class="flex items-end gap-2">
			<legend class="eyebrow mb-1">Antes</legend>
			<label class="flex flex-col gap-1 text-xs text-ink-muted">
				<span class="sr-only">Início do período anterior</span>
				<input
					type="date"
					class="figure rounded-sm border border-rule bg-surface px-2 py-1 text-ink"
					value={a?.initialdate ?? ''}
					onchange={(e) => setPart('a', 'initialdate', e.currentTarget.value)}
				/>
			</label>
			<span class="pb-1.5 text-xs text-ink-faint">até</span>
			<label class="flex flex-col gap-1 text-xs text-ink-muted">
				<span class="sr-only">Fim do período anterior</span>
				<input
					type="date"
					class="figure rounded-sm border border-rule bg-surface px-2 py-1 text-ink"
					value={a?.finaldate ?? ''}
					onchange={(e) => setPart('a', 'finaldate', e.currentTarget.value)}
				/>
			</label>
		</fieldset>

		<fieldset class="flex items-end gap-2">
			<legend class="eyebrow mb-1">Depois</legend>
			<label class="flex flex-col gap-1 text-xs text-ink-muted">
				<span class="sr-only">Início do período atual</span>
				<input
					type="date"
					class="figure rounded-sm border border-rule bg-surface px-2 py-1 text-ink"
					value={b?.initialdate ?? ''}
					onchange={(e) => setPart('b', 'initialdate', e.currentTarget.value)}
				/>
			</label>
			<span class="pb-1.5 text-xs text-ink-faint">até</span>
			<label class="flex flex-col gap-1 text-xs text-ink-muted">
				<span class="sr-only">Fim do período atual</span>
				<input
					type="date"
					class="figure rounded-sm border border-rule bg-surface px-2 py-1 text-ink"
					value={b?.finaldate ?? ''}
					onchange={(e) => setPart('b', 'finaldate', e.currentTarget.value)}
				/>
			</label>
		</fieldset>

		<!-- Duas leituras da MESMA comparação, e as duas valem:
		     • Cortina — o campo de calor de cada período, revelado ao arrastar.
		       Mostra a intensidade real de cada um.
		     • Diferença — onde subiu e onde caiu, já calculado.
		     Uma responde "como era cada período", a outra "o que mudou". Trocar
		     uma pela outra perde metade da pergunta. -->
		<fieldset class="flex items-center border border-rule" style:border-radius="var(--radius-sm)">
			<legend class="sr-only">Leitura da comparação</legend>
			{#each [{ id: 'cortina', label: 'Cortina', hint: 'Cada período de um lado do divisor' }, { id: 'diferenca', label: 'Diferença', hint: 'Onde subiu e onde caiu' }] as option (option.id)}
				<label
					title={option.hint}
					class="cursor-pointer px-2.5 py-1 text-xs has-checked:bg-surface-sunk has-checked:text-ink"
				>
					<input
						type="radio"
						name="cz-compare-view"
						class="sr-only"
						value={option.id}
						checked={view === option.id}
						onchange={() => onViewChange?.(option.id as 'cortina' | 'diferenca')}
					/>
					{option.label}
				</label>
			{/each}
		</fieldset>

		<div class="flex flex-wrap items-center gap-2">
			{#each presets as preset (preset.label)}
				<button
					type="button"
					class="cursor-pointer rounded-sm border border-rule bg-transparent px-2.5 py-1 text-xs text-ink-muted transition-colors hover:border-rule-strong hover:text-ink"
					onclick={() => {
						const next = preset.build();
						emit(next.a, next.b);
					}}
				>
					{preset.label}
				</button>
			{/each}
		</div>
	</div>

	<!-- O resumo. Um mapa de diferença sem número diz "mudou"; com número diz
	     quanto. -->
	{#if !ready}
		<p class="mt-3 text-sm text-ink-muted">
			Escolha os dois períodos, ou use um atalho, para ver onde mudou.
		</p>
	{:else if loading}
		<p class="mt-3 text-sm text-ink-faint">Comparando…</p>
	{:else if failed}
		<p class="mt-3 text-sm" style:color="var(--color-accent)">
			Não foi possível carregar um dos períodos. Tente de novo, ou escolha outro
			recorte.
		</p>
	{:else if summary && summary.before === 0 && summary.after === 0}
		<p class="mt-3 text-sm text-ink-muted">
			Nenhuma ocorrência registrada nos dois períodos — não há o que comparar.
		</p>
	{:else if summary}
		<p class="mt-3 max-w-prose text-sm text-ink-muted">
			<strong class="figure font-semibold text-ink">{nf.format(summary.after)}</strong>
			{summary.after === 1 ? 'ocorrência' : 'ocorrências'} no período de depois, contra
			<strong class="figure font-semibold text-ink">{nf.format(summary.before)}</strong>
			antes{#if summary.percent !== null}{' — '}
				<strong class="figure font-semibold text-ink"
					>{Math.abs(summary.percent)}%</strong
				>
				{summary.percent >= 0 ? 'a mais' : 'a menos'}{/if}.
			<span class="text-ink-faint">
				{nf.format(summary.worse)}
				{summary.worse === 1 ? 'área subiu' : 'áreas subiram'},
				{nf.format(summary.better)}
				{summary.better === 1 ? 'caiu' : 'caíram'}.
			</span>
		</p>

		<ul class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
			{#if view === 'cortina'}
				<li class="text-ink">Densidade nos dois lados</li>
				<li class="text-ink-faint">
					A mesma escala nos dois — é o que permite comparar intensidade. Arraste o
					divisor, ou use as setas do teclado com ele em foco.
				</li>
			{:else}
			<li class="text-ink">Mudança por área</li>
				{#each divergingLegend(theme) as item (item.label)}
				<li class="flex items-center gap-1.5">
					<span
						class="inline-block size-2.5 shrink-0 rounded-full"
						style:background-color={item.color}
						aria-hidden="true"
					></span>
					<span>{item.label}</span>
				</li>
			{/each}
			<li class="text-ink-faint">Círculo maior = movimento maior</li>
			{/if}
		</ul>
	{/if}

	<!-- Avisos editoriais. Não bloqueiam nada — o leitor compara o que quiser —,
	     mas comparar 30 dias contra 365 e ler "60% a menos" é conclusão errada
	     com aparência de dado, e o app não pode ficar calado sobre isso. Mesma
	     disciplina dos pisos do lede: quando o número engana, diga. -->
	{#if summary && view === 'diferenca' && summary.worse + summary.better > 0 && summary.worse + summary.better < 10}
		<p class="mt-2 text-xs text-ink-faint">
			Poucas áreas mudaram neste par de períodos — recortes mais longos mostram
			padrão; recortes curtos mostram sobretudo o acaso.
		</p>
	{/if}

	{#each warnings as warning (warning.kind)}
		<p class="mt-2 flex items-start gap-1.5 text-xs text-ink-muted">
			<span aria-hidden="true" class="pt-px" style:color="var(--color-accent)">▲</span>
			{#if warning.kind === 'duracao'}
				<span>
					Os períodos têm durações diferentes ({warning.daysBefore} contra
					{warning.daysAfter} dias). A variação percentual reflete isso, não só a
					mudança na violência.
				</span>
			{:else if warning.kind === 'sobreposicao'}
				<span>
					Os períodos se sobrepõem: as mesmas ocorrências entram nos dois lados da
					conta.
				</span>
			{:else}
				<span>Os dois períodos são iguais — a diferença será zero em toda parte.</span>
			{/if}
		</p>
	{/each}
</div>
