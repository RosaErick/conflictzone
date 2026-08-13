<script lang="ts">
	import '../app.css';
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { createQueryClient } from '$lib/query/client';
	import Header from '$lib/components/Header.svelte';

	let { children } = $props();

	const queryClient = createQueryClient();
</script>

<QueryClientProvider client={queryClient}>
	<div class="min-h-screen">
		<Header />
		{@render children()}
	</div>
</QueryClientProvider>
