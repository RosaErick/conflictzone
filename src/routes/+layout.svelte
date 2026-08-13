<script lang="ts">
	import '../app.css';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { createQueryClient } from '$lib/query/client';
	import Header from '$lib/components/Header.svelte';
	import { createTheme } from '$lib/state/theme.svelte';
	import { setContext } from 'svelte';

	let { children } = $props();

	const queryClient = createQueryClient();

	// Um tema para o app inteiro. Vai por contexto porque a rota o consome tão
	// fundo quanto o mapa e as figuras.
	const theme = createTheme();
	setContext('cz:theme', theme);
</script>

<QueryClientProvider client={queryClient}>
	<div class="min-h-screen">
		<Header {theme} />
		{@render children()}
	</div>
</QueryClientProvider>
