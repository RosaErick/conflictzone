<script lang="ts">
	import { DEFAULT_REGION } from '$lib/data/filters';
	import type { ThemeState } from '$lib/state/theme.svelte';
	import Logo from './Logo.svelte';

	// O tema vem de fora: quem desenha em JS (mapa, plots, grade) precisa do
	// mesmo valor, e um estado local aqui deixava todos eles no claro.
	let { theme }: { theme: ThemeState } = $props();
</script>

<header class="border-b border-rule">
	<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
		<div class="flex items-center gap-2.5">
			<a href="/" class="flex items-center gap-2.5 text-ink no-underline">
				<Logo size={22} />
				<!-- Sem gradiente no texto: o React usava `.gradient-text` e era um dos
				     tiques que a ADR-003 removeu. A marca é a mira; o nome é tipografia. -->
				<span class="font-serif text-lg font-semibold tracking-tight">Conflict Zone</span>
			</a>
			<!-- AC-12: o escopo é afirmado, não um controle desabilitado. No app React
			     isto era um botão cinza, que lia como feature inacabada (ADR-008). -->
			<span class="ml-1 border-l border-rule pl-3 text-sm text-ink-muted">{DEFAULT_REGION}</span>
		</div>

		<nav class="flex items-center gap-5 text-sm">
			<a href="/dados" class="text-ink-muted no-underline transition-colors hover:text-ink">Dados</a>
			<a href="/sobre" class="text-ink-muted no-underline transition-colors hover:text-ink">Sobre</a>
			<button
				type="button"
				onclick={() => theme.toggle()}
				class="flex cursor-pointer items-center border-0 bg-transparent p-0 text-ink-muted transition-colors hover:text-ink"
				aria-label={theme.value === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
				title={theme.value === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
			>
				{#if theme.value === 'dark'}
					<!-- Sol: no escuro, o botão oferece o claro. -->
					<svg
						width="17"
						height="17"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="1.75"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<circle cx="12" cy="12" r="4" />
						<path
							d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
						/>
					</svg>
				{:else}
					<svg
						width="17"
						height="17"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="1.75"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
					</svg>
				{/if}
			</button>
		</nav>
	</div>
</header>
