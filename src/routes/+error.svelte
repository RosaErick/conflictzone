<script lang="ts">
	import { base } from '$app/paths';
	import { page } from '$app/state';
</script>

<main class="mx-auto max-w-6xl px-6 py-16">
	<h1 class="font-serif text-2xl">{page.status}</h1>
	<p class="text-ink-muted mt-2">{page.error?.message ?? 'Algo deu errado.'}</p>
	<p class="mt-6"><a href="{base}/" class="text-ink-muted">Voltar ao início</a></p>
</main>
