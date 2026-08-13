<!--
  Conteúdo do popup de uma ocorrência.

  Componente Svelte de verdade, montado no nó DOM do popup pelo `Map.svelte` e
  desmontado no `close` — sem string de HTML, sem `getElementById`. O mapa React
  já tinha resolvido isso com `createRoot`; aqui é `mount`/`unmount`.

  O cromo do popup (fundo, borda, seta, botão de fechar) é pintado por regras
  **fora de `@layer`** em `app.css`: a folha do MapLibre também é sem layer, e
  regra sem layer vence regra em layer. Aqui dentro só entra conteúdo.
-->
<script lang="ts">
	import type { Incident } from '$lib/data/ui-types';
	import { SEVERITY, type Mode } from '$lib/viz/colors';

	interface Props {
		incident: Incident;
		theme?: Mode;
		onDetails?: (incident: Incident) => void;
	}

	let { incident, theme = 'light', onDetails }: Props = $props();

	/** Mesma classificação que pinta o ponto no mapa — popup e marca não divergem. */
	const severity = $derived(
		incident.fatalities > 0 ? 'fatal' : incident.injuries > 0 ? 'injury' : 'none'
	);
	const severityColor = $derived(SEVERITY[theme][severity]);
	const severityLabel = $derived(
		severity === 'fatal' ? 'Com mortes' : severity === 'injury' ? 'Com feridos' : 'Sem vítimas'
	);

	const when = $derived.by(() => {
		const parsed = new Date(`${incident.date}T${incident.time || '00:00'}`);
		if (Number.isNaN(parsed.getTime())) return incident.date;
		const day = parsed.toLocaleDateString('pt-BR', {
			weekday: 'short',
			day: '2-digit',
			month: 'short',
			year: 'numeric'
		});
		return incident.time ? `${day} · ${incident.time}` : day;
	});

	/** O endereço do provedor repete bairro/cidade/país; corta o ruído. */
	const place = $derived.by(() => {
		const raw = (incident.address ?? '').split(',')[0]?.trim();
		if (!raw) return null;
		const hood = incident.neighborhood?.trim().toLowerCase();
		return hood && raw.toLowerCase() === hood ? null : raw;
	});

	const coords = $derived(
		`${incident.latitude.toFixed(4)}, ${incident.longitude.toFixed(4)}`
	);
</script>

<article class="w-64 text-ink">
	<!-- Cabeçalho: a marca de gravidade repete a cor do ponto clicado, para o
	     olho ligar o cartão ao ponto sem precisar de legenda. -->
	<div class="flex items-start gap-2">
		<span
			class="mt-1.5 inline-block size-2.5 shrink-0 rounded-full"
			style="background:{severityColor}"
			aria-hidden="true"
		></span>
		<div class="min-w-0">
			<h4 class="font-serif text-[0.9375rem] leading-tight">{incident.type}</h4>
			<p class="mt-0.5 text-[0.6875rem] uppercase tracking-wide text-ink-faint">
				{severityLabel}
			</p>
		</div>
	</div>

	<dl class="mt-3 space-y-1.5 border-t border-rule pt-2.5 text-xs">
		<div class="flex gap-3">
			<dt class="w-16 shrink-0 text-ink-faint">Quando</dt>
			<dd class="figure min-w-0 flex-1 text-ink-muted">{when}</dd>
		</div>

		<div class="flex gap-3">
			<dt class="w-16 shrink-0 text-ink-faint">Onde</dt>
			<dd class="min-w-0 flex-1 text-ink-muted">
				{#if place}
					<span class="block truncate" title={place}>{place}</span>
				{/if}
				<span class="block">
					{incident.neighborhood || 'Bairro não informado'}{#if incident.region}<span
							class="text-ink-faint">, {incident.region}</span
						>{/if}
				</span>
			</dd>
		</div>

		<div class="flex gap-3">
			<dt class="w-16 shrink-0 text-ink-faint">Vítimas</dt>
			<dd class="min-w-0 flex-1">
				{#if incident.fatalities > 0 || incident.injuries > 0}
					<span class="flex flex-wrap gap-x-3 gap-y-0.5 text-ink-muted">
						{#if incident.fatalities > 0}
							<span>
								<strong class="figure font-semibold text-ink">{incident.fatalities}</strong>
								{incident.fatalities === 1 ? 'morte' : 'mortes'}
							</span>
						{/if}
						{#if incident.injuries > 0}
							<span>
								<strong class="figure font-semibold text-ink">{incident.injuries}</strong>
								{incident.injuries === 1 ? 'ferido' : 'feridos'}
							</span>
						{/if}
					</span>
				{:else}
					<span class="text-ink-muted">Nenhuma registrada</span>
				{/if}
			</dd>
		</div>

		<div class="flex gap-3">
			<dt class="w-16 shrink-0 text-ink-faint">Polícia</dt>
			<dd class="min-w-0 flex-1 text-ink-muted">
				{incident.policePresent ? 'Presente na ocorrência' : 'Sem registro de presença'}
			</dd>
		</div>

		<div class="flex gap-3">
			<dt class="w-16 shrink-0 text-ink-faint">Coord.</dt>
			<dd class="figure min-w-0 flex-1 text-ink-faint">{coords}</dd>
		</div>
	</dl>

	{#if onDetails}
		<button
			type="button"
			class="mt-3 w-full cursor-pointer border border-rule bg-transparent px-2 py-1.5 text-xs text-ink-muted transition-colors duration-150 hover:border-rule-strong hover:text-ink"
			onclick={() => onDetails?.(incident)}
		>
			Ver detalhes
		</button>
	{/if}
</article>
