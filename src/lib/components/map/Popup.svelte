<!--
  Conteúdo do popup de uma ocorrência.

  Componente Svelte de verdade, montado no nó DOM do popup pelo `Map.svelte` e
  desmontado no `close` — sem string de HTML, sem `getElementById`. O mapa React
  já tinha resolvido isso com `createRoot`; aqui é `mount`/`unmount`.
-->
<script lang="ts">
	import type { Incident } from '$lib/data/ui-types';

	interface Props {
		incident: Incident;
		onDetails?: (incident: Incident) => void;
	}

	let { incident, onDetails }: Props = $props();

	const dateLabel = $derived(
		(() => {
			const parsed = new Date(`${incident.date}T00:00:00`);
			return Number.isNaN(parsed.getTime())
				? incident.date
				: parsed.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
		})()
	);

	const victims = $derived(
		[
			incident.fatalities > 0
				? `${incident.fatalities} ${incident.fatalities === 1 ? 'morte' : 'mortes'}`
				: null,
			incident.injuries > 0
				? `${incident.injuries} ${incident.injuries === 1 ? 'ferido' : 'feridos'}`
				: null
		].filter(Boolean) as string[]
	);
</script>

<article class="min-w-56 max-w-72 font-sans text-ink dark:text-ink-dark">
	<h4 class="font-serif text-base leading-snug">{incident.type}</h4>

	<p class="mt-0.5 text-xs text-ink-muted dark:text-ink-muted-dark">
		{incident.neighborhood || 'Bairro não informado'} · {dateLabel}
		{#if incident.time}às {incident.time}{/if}
	</p>

	<dl class="mt-2 border-t border-rule pt-2 text-xs dark:border-rule-dark">
		<div class="flex justify-between gap-4">
			<dt class="text-ink-muted dark:text-ink-muted-dark">Vítimas</dt>
			<dd class="figure">{victims.length > 0 ? victims.join(' · ') : 'Nenhuma registrada'}</dd>
		</div>
		<div class="mt-1 flex justify-between gap-4">
			<dt class="text-ink-muted dark:text-ink-muted-dark">Presença policial</dt>
			<dd>{incident.policePresent ? 'Sim' : 'Não'}</dd>
		</div>
	</dl>

	{#if onDetails}
		<button
			type="button"
			class="mt-3 w-full border border-rule px-2 py-1 text-xs hover:border-rule-strong dark:border-rule-dark dark:hover:border-rule-strong-dark"
			onclick={() => onDetails?.(incident)}
		>
			Ver detalhes
		</button>
	{/if}
</article>
