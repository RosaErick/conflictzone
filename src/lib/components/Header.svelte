<script lang="ts">
	import { DEFAULT_REGION } from '$lib/data/filters';

	// Theme is an attribute on <html>, already set before first paint by the
	// inline script in app.html (AC-8). This only flips it and records the
	// choice, which then wins over the OS preference in both directions (AC-9).
	let theme = $state<'light' | 'dark'>('light');

	$effect(() => {
		theme = (document.documentElement.dataset.theme as 'light' | 'dark') ?? 'light';
	});

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.dataset.theme = theme;
		try {
			localStorage.setItem('cz:theme', theme);
		} catch {
			// Private mode / storage disabled: the toggle still works for this
			// session, it just won't be remembered. Not worth surfacing.
		}
	}
</script>

<header class="border-rule border-b">
	<div class="mx-auto flex max-w-6xl items-baseline justify-between gap-4 px-6 py-5">
		<div class="flex items-baseline gap-3">
			<a href="/" class="font-serif text-ink text-xl font-semibold no-underline">Conflict Zone</a>
			<!-- AC-12: scope is asserted, not a greyed-out control. In the React app
			     this was a disabled button, which read as an unfinished feature
			     rather than a deliberate editorial boundary (ADR-008). -->
			<span class="text-ink-muted text-sm">{DEFAULT_REGION}</span>
		</div>

		<nav class="flex items-center gap-5 text-sm">
			<a href="/dados" class="text-ink-muted hover:text-ink no-underline">Dados</a>
			<a href="/sobre" class="text-ink-muted hover:text-ink no-underline">Sobre</a>
			<button
				type="button"
				onclick={toggleTheme}
				class="text-ink-muted hover:text-ink cursor-pointer border-0 bg-transparent p-0 text-sm"
				aria-label={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
			>
				{theme === 'dark' ? 'Claro' : 'Escuro'}
			</button>
		</nav>
	</div>
</header>
