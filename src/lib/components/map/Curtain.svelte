<script lang="ts">
	/**
	 * A cortina de comparação: um divisor vertical arrastável sobre o mapa.
	 *
	 * ## Só o divisor mora aqui
	 *
	 * Este componente não sabe o que há dos dois lados. Ele reporta uma posição
	 * (0–1 da largura do mapa) e quem decide o que fazer com ela é o `Map`, que
	 * converte para longitude e filtra as camadas. Assim a cortina é testável e
	 * substituível sem tocar em MapLibre.
	 *
	 * ## Teclado não é opcional
	 *
	 * Uma cortina só de arrastar exclui quem não usa mouse. O divisor é um
	 * `role="slider"` de verdade: setas movem 2%, `Home`/`End` vão aos extremos,
	 * `Page` move 10%. O `aria-valuetext` diz a proporção em palavras, porque
	 * "0.42" não significa nada para quem ouve.
	 */
	interface Props {
		/** Posição do divisor, 0–1 da largura. */
		position: number;
		onPositionChange: (position: number) => void;
		/** Rótulo do lado esquerdo (período anterior). */
		leftLabel: string;
		/** Rótulo do lado direito (período atual). */
		rightLabel: string;
	}

	let { position, onPositionChange, leftLabel, rightLabel }: Props = $props();

	let host: HTMLDivElement | undefined = $state();
	let dragging = $state(false);

	const clamp = (value: number) => Math.min(0.95, Math.max(0.05, value));

	function fromClientX(clientX: number) {
		if (!host) return position;
		const rect = host.getBoundingClientRect();
		return clamp((clientX - rect.left) / rect.width);
	}

	function startDrag(event: PointerEvent) {
		dragging = true;
		// `setPointerCapture`: o arrasto continua mesmo se o ponteiro sair do
		// divisor — sem isso a cortina "solta" ao mover rápido.
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		onPositionChange(fromClientX(event.clientX));
	}

	function onMove(event: PointerEvent) {
		if (!dragging) return;
		onPositionChange(fromClientX(event.clientX));
	}

	function endDrag(event: PointerEvent) {
		dragging = false;
		(event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
	}

	function onKey(event: KeyboardEvent) {
		const step =
			event.key === 'PageUp' || event.key === 'PageDown' ? 0.1 : 0.02;
		let next: number | null = null;
		if (event.key === 'ArrowLeft' || event.key === 'PageDown') next = position - step;
		if (event.key === 'ArrowRight' || event.key === 'PageUp') next = position + step;
		if (event.key === 'Home') next = 0.05;
		if (event.key === 'End') next = 0.95;
		if (next === null) return;
		event.preventDefault();
		onPositionChange(clamp(next));
	}

	const percent = $derived(Math.round(position * 100));
</script>

<!-- `inset-0` sobre o mapa; só o divisor recebe ponteiro, o resto continua
     pertencendo ao mapa (arrastar o mapa tem que seguir funcionando). -->
<div bind:this={host} class="pointer-events-none absolute inset-0 z-10">
	<!-- Rótulos: dizem qual período é cada lado. Sem eles a cortina é bonita e
	     ilegível. -->
	<span
		class="absolute top-2 left-2 rounded-sm border border-rule bg-surface px-2 py-1 text-xs font-medium text-ink"
		style:opacity={position > 0.14 ? '1' : '0'}
		style:transition="opacity 150ms ease"
	>
		{leftLabel}
	</span>
	<span
		class="absolute top-2 right-2 rounded-sm border border-rule bg-surface px-2 py-1 text-xs font-medium text-ink"
		style:opacity={position < 0.86 ? '1' : '0'}
		style:transition="opacity 150ms ease"
	>
		{rightLabel}
	</span>

	<div
		class="pointer-events-auto absolute inset-y-0 w-8 -translate-x-1/2 cursor-ew-resize touch-none"
		style:left="{position * 100}%"
		role="slider"
		tabindex="0"
		aria-label="Divisor da comparação entre períodos"
		aria-valuemin={5}
		aria-valuemax={95}
		aria-valuenow={percent}
		aria-valuetext="{percent}% do mapa mostrando {leftLabel}"
		aria-orientation="vertical"
		onpointerdown={startDrag}
		onpointermove={onMove}
		onpointerup={endDrag}
		onpointercancel={endDrag}
		onkeydown={onKey}
	>
		<!-- A linha, com HALO.
		     Antes era 1 px em `ink-muted` — cinza sobre um basemap cinza, ou seja,
		     tecnicamente desenhada e visualmente inexistente. O basemap muda
		     (mínimo, detalhado, OSM completo) e o tema também, então nenhuma cor
		     sozinha sobrevive a todos: a solução é a mesma dos rótulos do mapa —
		     traço na tinta sobre um halo da superfície. -->
		<span
			class="absolute inset-y-0 left-1/2 w-[5px] -translate-x-1/2 bg-surface"
			style:opacity="0.85"
		></span>
		<span class="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-ink"></span>

		<!-- Punho: o alvo de toque tem 32 px de largura mesmo com a linha de 1 px,
		     porque um alvo de 1 px é inalcançável no toque. -->
		<span
			class="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-surface"
			style:box-shadow="0 2px 8px rgb(0 0 0 / 0.28)"
			style:transform-origin="center"
			style:scale={dragging ? '1.12' : '1'}
			style:transition="scale 120ms ease"
		>
			<svg
				width="16"
				height="16"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.5"
				stroke-linecap="round"
				stroke-linejoin="round"
				class="text-ink"
				aria-hidden="true"
			>
				<path d="m9 6-4 6 4 6M15 6l4 6-4 6" />
			</svg>
		</span>
	</div>
</div>
