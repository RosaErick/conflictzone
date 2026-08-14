<!--
  Linha do tempo do mapa — percorre o recorte mês a mês, com auto-play.

  A ADR-010 cortou a timeline com uma condição escrita: *"só volta com
  auto-play"*. Stepping manual não pagava a própria barra de controles; o que
  paga é a **narrativa** — ver a violência se mover no território ao longo dos
  meses. Por isso ligar a timeline já começa a reproduzir (salvo movimento
  reduzido): a primeira coisa que o leitor vê é o movimento, não um controle
  esperando ser descoberto.

  Controlado e cego: recebe o período do recorte e emite a janela escolhida.
  Não busca dado, não conhece MapLibre, não sabe que existe `/density/`. Quem
  liga isso ao mapa é o `Map.svelte`.

  Visual: fio de 1px e espaço (ADR-003). Sem card, sem sombra, sem raio grande.
  Os tokens são os mesmos nos dois temas — daí não haver variante `dark:`.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { clampIndex, monthSteps, nextIndex } from '$lib/data/timeWindow';
	import { prefersReducedMotion } from './mapState';

	interface Props {
		/** Início do recorte da página. */
		rangeStart: Date | undefined;
		/** Fim do recorte da página. */
		rangeEnd: Date | undefined;
		/**
		 * Janela escolhida, ou **`null` = timeline desligada** (o mapa volta ao
		 * período cheio). Emitida só quando muda de fato — o componente guarda a
		 * última emissão, então uma prop recriada pelo pai não vira refetch.
		 */
		onWindowChange: (w: { initialdate: string; finaldate: string } | null) => void;
	}

	let { rangeStart, rangeEnd, onWindowChange }: Props = $props();

	/**
	 * 1200 ms por mês, 600 ms em 2x.
	 *
	 * Não é gosto: cada passo é uma **janela distinta** e, portanto, um fetch
	 * distinto (cacheado depois da primeira passada). Abaixo de ~1 s a série
	 * roda mais rápido do que a rede responde na primeira volta e o mapa pisca
	 * vazio; acima de ~2 s o movimento deixa de ser movimento e vira uma
	 * sequência de estados parados. 1200 ms também é tempo de ler o rótulo do
	 * mês, que é a legenda do que se está vendo. O 2x existe para a segunda
	 * passada, já com tudo em cache, e para recorte longo (2020→hoje são ~80
	 * meses: 96 s em 1x, 48 s em 2x).
	 */
	const BASE_INTERVAL_MS = 1200;

	// Lido uma vez: a preferência do sistema não muda no meio de uma sessão com
	// frequência que justifique um listener, e a decisão que ela governa
	// (auto-iniciar ou não) só é tomada ao ligar a timeline.
	const reducedMotion = prefersReducedMotion();

	const steps = $derived(monthSteps(rangeStart, rangeEnd));
	/** Timeline só faz sentido com mais de um mês no recorte. */
	const usable = $derived(steps.length > 1);

	let active = $state(false);
	let playing = $state(false);
	let speed = $state<1 | 2>(1);
	/** Fim da reprodução alcançado — some ao mexer em qualquer coisa. */
	let finished = $state(false);
	let index = $state(0);

	const current = $derived(steps[clampIndex(index, steps.length)]);

	// O recorte muda por baixo da timeline: encurtar o período deixaria o índice
	// apontando para fora da lista.
	$effect(() => {
		const total = steps.length;
		untrack(() => {
			const next = clampIndex(index, total);
			if (next !== index) index = next;
			if (total <= 1 && active) stop();
		});
	});

	// --- Emissão da janela --------------------------------------------------
	// `lastEmitted` é `let` puro, não `$state`: é memória do efeito, não estado
	// da UI. Como `$state` ele se leria e se escreveria dentro do próprio efeito.
	let lastEmitted: string | null = null;

	$effect(() => {
		const window_ = active && current ? { initialdate: current.initialdate, finaldate: current.finaldate } : null;
		const key = window_ ? `${window_.initialdate}..${window_.finaldate}` : 'off';
		if (key === lastEmitted) return;
		lastEmitted = key;
		// `untrack` na chamada: o callback é prop e pode ser recriado pelo pai a
		// cada render. Sem isto, um pai que guarda a janela em estado fecharia o
		// laço emitir → renderizar → emitir.
		untrack(() => onWindowChange(window_));
	});

	// --- Auto-play ----------------------------------------------------------
	$effect(() => {
		if (!playing) return;
		const period = BASE_INTERVAL_MS / speed;
		const timer = setInterval(() => {
			const next = nextIndex(untrack(() => index), steps.length);
			if (next === null) {
				// Para sozinho no fim, e diz que parou. Não cicla (ver timeWindow.ts).
				playing = false;
				finished = true;
				return;
			}
			index = next;
		}, period);
		return () => clearInterval(timer);
	});

	function start() {
		active = true;
		finished = false;
		// Ligar a timeline já reproduz — exceto sob movimento reduzido, onde o
		// leitor pede o play explicitamente e o passo é seco (sem transição).
		playing = !reducedMotion;
		index = 0;
	}

	function stop() {
		active = false;
		playing = false;
		finished = false;
		index = 0;
	}

	function togglePlay() {
		if (playing) {
			playing = false;
			return;
		}
		// Dar play no último mês recomeça a série — a alternativa é um botão que
		// não faz nada.
		if (nextIndex(index, steps.length) === null) index = 0;
		finished = false;
		playing = true;
	}

	function goTo(next: number) {
		index = clampIndex(next, steps.length);
		finished = false;
	}

	/** Arrastar é comando do leitor: pausa a reprodução em vez de brigar com ela. */
	function onScrub(event: Event & { currentTarget: HTMLInputElement }) {
		playing = false;
		goTo(Number(event.currentTarget.value));
	}

	const atStart = $derived(index <= 0);
	const atEnd = $derived(nextIndex(index, steps.length) === null);
</script>

<div class="mt-3 border-t border-rule pt-3">
	<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
		<button
			type="button"
			class="cursor-pointer rounded-sm border border-rule bg-transparent px-2.5 py-1 text-xs text-ink disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:bg-surface-sunk"
			aria-pressed={active}
			disabled={!usable}
			onclick={() => (active ? stop() : start())}
		>
			{active ? 'Desligar linha do tempo' : 'Linha do tempo'}
		</button>

		{#if active && current}
			<div class="flex items-center gap-1.5">
				<button
					type="button"
					class="cursor-pointer rounded-sm border border-rule bg-transparent px-2 py-1 text-xs text-ink disabled:cursor-not-allowed disabled:opacity-40"
					aria-label="Mês anterior"
					disabled={atStart}
					onclick={() => {
						playing = false;
						goTo(index - 1);
					}}>◀</button
				>

				<button
					type="button"
					class="cursor-pointer rounded-sm border border-rule bg-transparent px-2 py-1 text-xs text-ink"
					aria-label={playing ? 'Pausar' : 'Reproduzir'}
					aria-pressed={playing}
					onclick={togglePlay}>{playing ? '❚❚' : '▶'}</button
				>

				<button
					type="button"
					class="cursor-pointer rounded-sm border border-rule bg-transparent px-2 py-1 text-xs text-ink disabled:cursor-not-allowed disabled:opacity-40"
					aria-label="Próximo mês"
					disabled={atEnd}
					onclick={() => {
						playing = false;
						goTo(index + 1);
					}}>▶</button
				>

				<!-- Duas velocidades bastam; um seletor de quatro seria mais cromo do
				     que controle. -->
				<button
					type="button"
					class="cursor-pointer rounded-sm border border-rule bg-transparent px-2 py-1 text-xs text-ink-muted"
					aria-label={`Velocidade ${speed}x — alternar para ${speed === 1 ? 2 : 1}x`}
					onclick={() => (speed = speed === 1 ? 2 : 1)}>{speed}x</button
				>
			</div>

			<!-- Figura tabular e largura mínima: o rótulo troca a cada passo e não
			     pode empurrar os botões de lado enquanto reproduz. -->
			<span class="figure min-w-[9.5rem] text-sm text-ink">{current.label}</span>
		{/if}
	</div>

	{#if active && current}
		<div class="mt-2">
			<input
				type="range"
				class="w-full accent-accent"
				min="0"
				max={steps.length - 1}
				step="1"
				value={index}
				aria-label="Mês exibido no mapa"
				aria-valuetext={current.label}
				oninput={onScrub}
			/>
			<div class="mt-1 flex justify-between text-xs text-ink-faint">
				<span class="figure">{steps[0].label}</span>
				<span class="figure">{steps[steps.length - 1].label}</span>
			</div>
		</div>
	{/if}

	<!-- Uma região de status só, com a frase que muda. Anunciar cada mês seria
	     tagarelice; anunciar o fim da reprodução é o que o leitor não vê. -->
	<p role="status" class="mt-2 text-xs text-ink-muted">
		{#if !usable}
			Selecione um período com mais de um mês para percorrer o mapa no tempo.
		{:else if !active}
			O mapa mostra o período inteiro do recorte.
		{:else if finished}
			Fim do período — {steps[steps.length - 1].label}.
		{:else if playing}
			Reproduzindo mês a mês; só o mapa muda.
		{:else}
			Mês a mês; só o mapa muda.
		{/if}
	</p>
</div>
