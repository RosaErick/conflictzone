<script lang="ts">
	import { base } from '$app/paths';
	import { createQuery } from '@tanstack/svelte-query';
	import { getHealth, checkFogoCruzadoHealth } from '$lib/api/occurrences';

	// AC-13: provenance is visible without interaction. Two independent signals,
	// as the React app established: the external provider being reachable is a
	// different question from our own database being fresh. The banner used to
	// claim "operational" while serving week-old data by checking only the first.
	const db = createQuery(() => ({ queryKey: ['health'], queryFn: getHealth, retry: false }));
	const provider = createQuery(() => ({
		queryKey: ['health', 'fogo-cruzado'],
		queryFn: checkFogoCruzadoHealth,
		retry: false
	}));

	const ageHours = $derived(db.data?.lastIngestion?.ageHours ?? null);

	// Priority: provider down → stale data → ok. Worst news first.
	const state = $derived.by(() => {
		if (provider.data && provider.data.status !== 'online') return 'provider-down' as const;
		if (db.data && db.data.lastIngestion === null) return 'no-ingestion' as const;
		if (ageHours !== null && ageHours >= 12) return 'stale' as const;
		if (ageHours !== null) return 'ok' as const;
		return 'unknown' as const;
	});

	function freshness(hours: number): string {
		if (hours < 1) return 'menos de 1 hora';
		if (hours < 48) return `${Math.round(hours)} horas`;
		return `${Math.round(hours / 24)} dias`;
	}
</script>

<p class="text-ink-faint text-sm">
	Dados do
	<a href="https://fogocruzado.org.br" target="_blank" rel="noopener noreferrer" class="text-ink-muted">
		Instituto Fogo Cruzado</a
	>.
	{#if state === 'provider-down'}
		<span data-state="error">Provedor de dados indisponível.</span>
	{:else if state === 'no-ingestion'}
		<span data-state="stale">Nenhuma ingestão concluída.</span>
	{:else if state === 'stale' && ageHours !== null}
		<span data-state="stale">Atualizados há {freshness(ageHours)}.</span>
	{:else if state === 'ok' && ageHours !== null}
		<span data-state="ok">Atualizados há {freshness(ageHours)}.</span>
	{/if}
	<a href="{base}/sobre" class="text-ink-muted">Metodologia e limites</a>.
</p>
