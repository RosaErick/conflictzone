<script module lang="ts">
	import type { FilterState as FilterStateType } from '$lib/data/filters';

	/**
	 * Quantos filtros **não-período** estão ativos — o número no botão do dock.
	 * Vive no script de módulo porque quem chama é outro componente; um `export`
	 * no script de instância viraria prop, não export de módulo.
	 */
	export const activeCount = (f: FilterStateType) =>
		f.incidentTypes.length +
		(f.policePresence !== 'all' ? 1 : 0) +
		(f.victimStatus !== 'all' ? 1 : 0) +
		(f.timeOfDay !== 'all' ? 1 : 0);
</script>

<script lang="ts">
	/**
	 * The non-period filters, plus the removable chips for whatever is active.
	 *
	 * Native-first (ADR-006): three single-choice filters are native <select>,
	 * which gets keyboard, screen-reader and mobile behaviour for free and costs
	 * no dependency. Only the multi-select of types needs more than native gives,
	 * and that's a <details> with checkboxes — still no library.
	 */
	import {
		policeOptions,
		victimOptions,
		timeOfDayOptions,
		defaultFilters,
		getDefaultDateRange,
		type FilterState
	} from '$lib/data/filters';
	import { formatDate, formatRangeLabel } from '$lib/data/dateRange';

	interface Props {
		/**
		 * Qual metade renderizar. O dock flutuante mostra os **chips** sempre (são
		 * o resumo do recorte, e removíveis) e esconde os **controles** atrás de
		 * uma revelação, para caber numa linha quando está grudado no topo.
		 */
		part?: 'all' | 'controls' | 'chips';
		filters: FilterState;
		onChange: (next: FilterState) => void;
		/** Occurrence types available in the selected period. */
		types: string[];
		typesLoading?: boolean;
	}

	let { part = 'all', filters, onChange, types, typesLoading = false }: Props = $props();

	const set = <K extends keyof FilterState>(key: K, value: FilterState[K]) =>
		onChange({ ...filters, [key]: value });

	function toggleType(type: string) {
		const has = filters.incidentTypes.includes(type);
		set(
			'incidentTypes',
			has ? filters.incidentTypes.filter((t) => t !== type) : [...filters.incidentTypes, type]
		);
	}

	// The period counts as "active" only when it differs from the default, so the
	// default last-month view doesn't open with a chip telling the reader
	// something they didn't do.
	const periodActive = $derived.by(() => {
		const d = getDefaultDateRange();
		// Compare by rendered day, not by instant: the default range carries a
		// clock time, so two Dates for the same day are not `===` equal.
		const key = (x: Date | undefined) => (x ? formatDate(x) : '');
		return (
			key(filters.dateRange.start) !== key(d.start) || key(filters.dateRange.end) !== key(d.end)
		);
	});

	const chips = $derived.by(() => {
		const out: Array<{ label: string; remove: () => void }> = [];
		if (periodActive) {
			out.push({
				label: `Período: ${formatRangeLabel(filters.dateRange)}`,
				remove: () => set('dateRange', getDefaultDateRange())
			});
		}
		for (const t of filters.incidentTypes) {
			out.push({ label: t, remove: () => toggleType(t) });
		}
		if (filters.policePresence !== 'all') {
			out.push({
				label: `Polícia: ${policeOptions.find((o) => o.value === filters.policePresence)?.label}`,
				remove: () => set('policePresence', 'all')
			});
		}
		if (filters.victimStatus !== 'all') {
			out.push({
				label: `Vítimas: ${victimOptions.find((o) => o.value === filters.victimStatus)?.label}`,
				remove: () => set('victimStatus', 'all')
			});
		}
		if (filters.timeOfDay !== 'all') {
			out.push({
				label: `Horário: ${timeOfDayOptions.find((o) => o.value === filters.timeOfDay)?.label}`,
				remove: () => set('timeOfDay', 'all')
			});
		}
		return out;
	});
</script>

{#if part !== 'chips'}
<div class="flex flex-wrap items-center gap-2.5">
	<details class="relative">
		<summary
			class="border-rule text-ink cursor-pointer list-none rounded-sm border px-3 py-1.5 text-sm"
		>
			{filters.incidentTypes.length > 0
				? `${filters.incidentTypes.length} tipo${filters.incidentTypes.length > 1 ? 's' : ''}`
				: 'Tipo de ocorrência'}
		</summary>
		<div
			class="border-rule bg-surface absolute z-10 mt-1 max-h-64 w-64 overflow-y-auto border p-2 shadow-none"
		>
			{#if typesLoading}
				<p class="text-ink-faint p-1 text-sm">Carregando…</p>
			{:else if types.length === 0}
				<p class="text-ink-faint p-1 text-sm">Nenhum tipo no período.</p>
			{:else}
				{#each types as type (type)}
					<label class="hover:bg-surface-sunk flex cursor-pointer items-center gap-2 p-1 text-sm">
						<input
							type="checkbox"
							checked={filters.incidentTypes.includes(type)}
							onchange={() => toggleType(type)}
						/>
						{type}
					</label>
				{/each}
			{/if}
		</div>
	</details>

	<label class="text-ink-muted text-sm">
		<span class="sr-only">Presença policial</span>
		<select
			class="border-rule text-ink rounded-sm border px-2 py-1.5 text-sm"
			value={filters.policePresence}
			onchange={(e) => set('policePresence', e.currentTarget.value as FilterState['policePresence'])}
		>
			{#each policeOptions as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
		</select>
	</label>

	<label class="text-ink-muted text-sm">
		<span class="sr-only">Vítimas</span>
		<select
			class="border-rule text-ink rounded-sm border px-2 py-1.5 text-sm"
			value={filters.victimStatus}
			onchange={(e) => set('victimStatus', e.currentTarget.value as FilterState['victimStatus'])}
		>
			{#each victimOptions as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
		</select>
	</label>

	<label class="text-ink-muted text-sm">
		<span class="sr-only">Horário</span>
		<select
			class="border-rule text-ink rounded-sm border px-2 py-1.5 text-sm"
			value={filters.timeOfDay}
			onchange={(e) => set('timeOfDay', e.currentTarget.value as FilterState['timeOfDay'])}
		>
			{#each timeOfDayOptions as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
		</select>
	</label>

</div>
{/if}

<!-- `w-full` (base 100%) empurra os chips para a própria linha. Este componente
     tem duas raízes e a seção que o usa é um `flex flex-wrap`, então sem isso a
     lista vira irmã de flex e senta ao LADO dos controles, desalinhada com o
     resto da seção. -->
{#if part !== 'controls' && chips.length > 0}
	<ul class="flex w-full flex-wrap items-center gap-2">
		{#each chips as chip (chip.label)}
			<li>
				<button
					type="button"
					onclick={chip.remove}
					class="border-rule text-ink-muted hover:text-ink cursor-pointer rounded-sm border bg-transparent px-2 py-0.5 text-xs"
					aria-label={`Remover filtro: ${chip.label}`}
				>
					{chip.label} ✕
				</button>
			</li>
		{/each}
	</ul>
{/if}
