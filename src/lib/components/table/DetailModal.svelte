<script lang="ts">
	/**
	 * Detalhe de uma ocorrência — spec 05-dados AC-12/AC-13.
	 *
	 * `<dialog>` nativo com `showModal()` (ADR-006). Esc, foco preso, `inert` no
	 * resto da página e `::backdrop` vêm de graça; a versão React disto carregava
	 * um Dialog de biblioteca para reimplementar as mesmas quatro coisas.
	 */
	import type { Incident } from '$lib/data/ui-types';

	interface Props {
		/** `null` fecha. O diálogo é controlado pela seleção, não por um booleano. */
		incident: Incident | null;
		onClose: () => void;
	}

	let { incident, onClose }: Props = $props();

	let dialog: HTMLDialogElement | null = $state(null);

	// `showModal()` num diálogo já aberto lança — daí os dois guardas de `open`.
	$effect(() => {
		if (!dialog) return;
		if (incident && !dialog.open) dialog.showModal();
		else if (!incident && dialog.open) dialog.close();
	});
</script>

<dialog
	bind:this={dialog}
	class="border-rule bg-surface text-ink m-auto w-[min(34rem,calc(100vw-2rem))] rounded-[3px] border p-0"
	onclose={onClose}
	aria-labelledby="detalhe-titulo"
>
	{#if incident}
		<div class="border-rule flex items-start justify-between gap-4 border-b px-5 py-4">
			<div>
				<h2 id="detalhe-titulo" class="text-lg">
					{incident.neighborhood}
				</h2>
				<p class="text-ink-muted text-sm">{incident.type} · {incident.region}</p>
			</div>
			<button
				type="button"
				class="text-ink-faint hover:text-ink cursor-pointer border-0 bg-transparent text-sm"
				onclick={() => dialog?.close()}
			>
				Fechar
			</button>
		</div>

		<dl class="grid grid-cols-2 gap-x-6 gap-y-3 px-5 py-4 text-sm">
			<div>
				<dt class="text-ink-faint text-xs">Data</dt>
				<dd class="figure font-mono">{incident.date}</dd>
			</div>
			<div>
				<dt class="text-ink-faint text-xs">Horário</dt>
				<dd class="figure font-mono">{incident.time}</dd>
			</div>
			<div>
				<dt class="text-ink-faint text-xs">Mortos</dt>
				<dd class="figure font-mono">{incident.fatalities}</dd>
			</div>
			<div>
				<dt class="text-ink-faint text-xs">Feridos</dt>
				<dd class="figure font-mono">{incident.injuries}</dd>
			</div>
			<div>
				<dt class="text-ink-faint text-xs">Presença policial</dt>
				<dd>{incident.policePresent ? 'Sim' : 'Não'}</dd>
			</div>
			<div>
				<dt class="text-ink-faint text-xs">Coordenadas</dt>
				<dd class="figure font-mono text-xs">
					{incident.latitude.toFixed(5)}, {incident.longitude.toFixed(5)}
				</dd>
			</div>
			<div class="col-span-2">
				<dt class="text-ink-faint text-xs">Identificador</dt>
				<dd class="figure font-mono text-xs break-all">{incident.id}</dd>
			</div>
		</dl>
	{/if}
</dialog>

<style>
	/* Véu sóbrio: escurece o que está atrás sem blur nem gradiente (ADR-003). */
	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}
</style>
