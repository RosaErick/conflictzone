<script lang="ts">
	/**
	 * A marca: a mira do app React, redesenhada para o tom editorial.
	 *
	 * SVG inline, não `lucide-svelte`: é um ícone só, e uma dependência de
	 * biblioteca de ícones para isso não se paga (ADR-006). O anel usa
	 * `currentColor`, então acompanha o tema sem prop nenhuma; o ponto central é
	 * o vermelho de "com mortes" do mapa — a marca é uma leitura em miniatura do
	 * produto, não um enfeite.
	 *
	 * O mesmo desenho está em `static/favicon.svg`. Mudou aqui, muda lá.
	 */
	import { SEVERITY } from '$lib/viz/colors';

	let { size = 20 }: { size?: number } = $props();
</script>

<svg
	viewBox="0 0 32 32"
	width={size}
	height={size}
	aria-hidden="true"
	focusable="false"
	class="shrink-0"
>
	<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
		<circle cx="16" cy="16" r="9.5" />
		<path d="M16 3.2v3.6M16 25.2v3.6M3.2 16h3.6M25.2 16h3.6" />
	</g>
	<circle cx="16" cy="16" r="3.4" fill={SEVERITY.light.fatal} />
</svg>
