<script lang="ts">
	/**
	 * A tabela de ocorrências — spec `docs/specs/05-dados/spec.md`.
	 *
	 * `<table>` semântica de verdade, não `<div>`s com grid: cabeçalho, escopo de
	 * coluna e `aria-sort` só existem em tabela, e o `tabular-nums` do `app.css`
	 * já mira `table td, table th` (AC-21).
	 *
	 * O componente é **controlado**: não guarda página, tamanho nem ordenação. Ele
	 * recebe o estado e devolve intenção; quem decide é `lib/data/table.ts`, puro
	 * e testado. Nada aqui ordena nem pagina no cliente — isso é do servidor.
	 *
	 * Editorial (ADR-003): fio de 1px e espaço branco. Sem card, sem sombra, sem
	 * blur. Tokens base (`text-ink`, `border-rule`) porque o tema escuro redefine
	 * essas mesmas variáveis — não há variante `dark:` neste arquivo.
	 */
	import { pageRange } from '$lib/data/pageRange';
	import {
		PAGE_SIZES,
		SORTABLE_COLUMNS,
		ariaSort,
		type SortableField,
		type TableState
	} from '$lib/data/table';
	import type { DataStateKind } from '$lib/data/dataState';
	import type { PaginationMeta } from '$lib/data/api-types';
	import type { Incident } from '$lib/data/ui-types';

	interface Props {
		/** Linhas já visíveis (o filtro de horário do cliente já foi aplicado). */
		rows: Incident[];
		state: DataStateKind;
		table: TableState;
		pagination?: PaginationMeta;
		/** Busca em voo com linhas anteriores na tela (AC-20). */
		isFetching?: boolean;
		/** Linhas da página escondidas pelo filtro de horário (AC-15). */
		hiddenByTime?: number;
		onSort: (field: SortableField) => void;
		onPage: (page: number) => void;
		onPageSize: (take: number) => void;
		onSelect: (incident: Incident) => void;
		/**
		 * "Ver no mapa": leva a câmera até a ocorrência e a destaca. Separado do
		 * `onSelect` de propósito — ver onde foi e ler o detalhe são duas
		 * perguntas, e juntá-las num clique só obrigaria a fechar um modal para
		 * enxergar o mapa.
		 */
		onFocusMap?: (incident: Incident) => void;
	}

	let {
		rows,
		state,
		table,
		pagination,
		isFetching = false,
		hiddenByTime = 0,
		onSort,
		onPage,
		onPageSize,
		onSelect,
		onFocusMap
	}: Props = $props();

	const totalPages = $derived(pagination?.pages ?? 1);
	const pages = $derived(pageRange(table.page, totalPages));

	// Altura estável (AC-20): o esqueleto e os painéis de estado ocupam a mesma
	// faixa que uma página de resultados, então trocar de estado não faz a página
	// pular. Capado para não reservar 100 linhas de altura vazia.
	const skeletonRows = $derived(Math.min(table.take, 8));

	const formatInt = (n: number) => n.toLocaleString('pt-BR');
</script>

<div class="flex flex-wrap items-baseline justify-between gap-3">
	<p class="text-ink-muted text-sm" aria-live="polite">
		{#if pagination}
			<span class="figure font-mono">{formatInt(pagination.total)}</span>
			{pagination.total === 1 ? 'ocorrência' : 'ocorrências'} no recorte · página
			<span class="figure font-mono">{table.page}</span>
			de <span class="figure font-mono">{formatInt(totalPages)}</span>
		{:else}
			Ocorrências do recorte selecionado
		{/if}
	</p>
	{#if isFetching && state !== 'loading'}
		<p class="text-ink-faint text-xs">Atualizando…</p>
	{/if}
</div>

{#if hiddenByTime > 0}
	<!-- AC-15: a API não filtra por hora, então o corte é no cliente e só alcança
	     a página. Dito em voz alta em vez de deixar a contagem "não bater". -->
	<p class="text-ink-faint mt-2 text-xs">
		<span class="figure font-mono">{formatInt(hiddenByTime)}</span>
		{hiddenByTime === 1 ? 'linha desta página está' : 'linhas desta página estão'} fora do horário
		selecionado. O filtro de horário é aplicado sobre a página, e o total acima é o do recorte
		inteiro.
	</p>
{/if}

<div class="mt-4">
	{#if state === 'loading'}
		<div class="animate-pulse" aria-busy="true" aria-label="Carregando ocorrências">
			<div class="border-rule-strong border-b py-2">
				<div class="bg-surface-sunk h-3 w-full"></div>
			</div>
			{#each Array.from({ length: skeletonRows }) as _, i (i)}
				<div class="border-rule border-b py-3">
					<div class="bg-surface-sunk h-4 w-full"></div>
				</div>
			{/each}
		</div>
	{:else if state === 'stale'}
		<p class="text-ink-muted flex min-h-64 items-center justify-center px-4 text-center text-sm">
			Os dados estão temporariamente desatualizados no servidor. Nada é mostrado aqui para não
			apresentar um recorte velho como se fosse o atual.
		</p>
	{:else if state === 'error'}
		<p class="text-ink-muted flex min-h-64 items-center justify-center px-4 text-center text-sm">
			Não foi possível carregar as ocorrências. Nenhuma linha é exibida — uma tabela vazia aqui
			seria lida como “não houve ocorrências”.
		</p>
	{:else if state === 'empty'}
		<p class="text-ink-muted flex min-h-64 items-center justify-center px-4 text-center text-sm">
			Nenhuma ocorrência neste recorte. Tente ampliar o período ou remover filtros.
		</p>
	{:else}
		<div class="overflow-x-auto" aria-busy={isFetching}>
			<table class="w-full border-collapse text-sm {isFetching ? 'opacity-60' : ''}">
				<caption class="sr-only">
					Ocorrências de violência armada no recorte selecionado, ordenáveis por coluna.
				</caption>
				<thead>
					<tr class="border-rule-strong border-b">
						{#each SORTABLE_COLUMNS as column (column.field)}
							{@const sorted = table.sort?.field === column.field}
							<th
								scope="col"
								class="px-2 py-2 text-left font-normal {column.field === 'fatalities'
									? 'text-right'
									: ''}"
								aria-sort={ariaSort(table.sort, column.field)}
							>
								<button
									type="button"
									class="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs tracking-wide uppercase {sorted
										? 'text-accent'
										: 'text-ink-faint hover:text-ink'}"
									onclick={() => onSort(column.field)}
								>
									{column.label}
									<!-- Forma além da cor: o acento sozinho não indica nada. -->
									<span aria-hidden="true" class="text-[0.65rem]">
										{sorted ? (table.sort?.dir === 'desc' ? '▼' : '▲') : '↕'}
									</span>
								</button>
								{#if column.field === 'fatalities'}
									<!-- A coluna carrega dois números; a legenda mora no cabeçalho para
									     a célula ficar só com as figuras, alinhadas. -->
									<span class="text-ink-faint block text-[0.65rem] normal-case">
										mortos · feridos
									</span>
								{/if}
							</th>
						{/each}
						<th scope="col" class="text-ink-faint px-2 py-2 text-left text-xs font-normal uppercase">
							Polícia
						</th>
						<th scope="col" class="px-2 py-2 text-right">
							<span class="sr-only">Ações</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as incident (incident.id)}
						<tr class="border-rule hover:bg-surface-sunk border-b">
							<td class="figure px-2 py-2 font-mono whitespace-nowrap">
								{incident.date}
								<span class="text-ink-faint">{incident.time}</span>
							</td>
							<td class="px-2 py-2">
								{incident.neighborhood}
								<span class="text-ink-faint">· {incident.region}</span>
							</td>
							<td class="px-2 py-2">{incident.type}</td>
							<td class="figure px-2 py-2 text-right font-mono whitespace-nowrap">
								{#if incident.fatalities > 0 || incident.injuries > 0}
									{incident.fatalities}<span class="sr-only"> mortos</span>
									<span class="text-ink-faint">·</span>
									<span class={incident.injuries > 0 ? 'text-ink' : 'text-ink-faint'}
										>{incident.injuries}</span
									><span class="sr-only"> feridos</span>
								{:else}
									<span class="text-ink-faint">—</span>
									<span class="sr-only">sem vítimas</span>
								{/if}
							</td>
							<td class="px-2 py-2">
								{#if incident.policePresent}
									Presente
								{:else}
									<span class="text-ink-faint">—</span>
								{/if}
							</td>
							<td class="px-2 py-2 text-right whitespace-nowrap">
								{#if onFocusMap}
									<button
										type="button"
										class="text-ink-faint hover:text-ink mr-3 cursor-pointer border-0 bg-transparent align-middle"
										onclick={() => onFocusMap(incident)}
										title="Ver no mapa"
										aria-label={`Ver no mapa: ocorrência em ${incident.neighborhood}, ${incident.date} às ${incident.time}`}
									>
										<!-- Alfinete, não texto: a coluna já é estreita e o rótulo
										     acessível carrega o significado. -->
										<svg
											width="14"
											height="14"
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											stroke-linecap="round"
											stroke-linejoin="round"
											aria-hidden="true"
										>
											<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
											<circle cx="12" cy="10" r="3" />
										</svg>
									</button>
								{/if}
								<button
									type="button"
									class="text-ink-faint hover:text-ink cursor-pointer border-0 bg-transparent text-xs underline underline-offset-2"
									onclick={() => onSelect(incident)}
									aria-label={`Detalhe da ocorrência em ${incident.neighborhood}, ${incident.date} às ${incident.time}`}
								>
									Detalhe
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>

{#if state === 'ready' || state === 'empty'}
	<div class="mt-6 flex flex-wrap items-center justify-between gap-4">
		<label class="text-ink-muted text-sm">
			Itens por página
			<select
				class="border-rule text-ink ml-2 rounded-sm border px-2 py-1 text-sm"
				value={table.take}
				onchange={(e) => onPageSize(Number(e.currentTarget.value))}
			>
				{#each PAGE_SIZES as size (size)}
					<option value={size}>{size}</option>
				{/each}
			</select>
		</label>

		{#if totalPages > 1}
			<nav aria-label="Paginação" class="flex flex-wrap items-center gap-1">
				<button
					type="button"
					class="border-rule text-ink cursor-pointer rounded-sm border px-2 py-1 text-sm disabled:cursor-default disabled:opacity-40"
					disabled={table.page <= 1}
					onclick={() => onPage(table.page - 1)}
				>
					Anterior
				</button>
				{#each pages as item, i (`${item}-${i}`)}
					{#if item === 'ellipsis'}
						<span class="text-ink-faint px-1 text-sm" aria-hidden="true">…</span>
					{:else}
						<button
							type="button"
							class="figure cursor-pointer rounded-sm border px-2 py-1 font-mono text-sm {item ===
							table.page
								? 'border-accent text-accent'
								: 'border-rule text-ink'}"
							aria-current={item === table.page ? 'page' : undefined}
							onclick={() => onPage(item)}
						>
							{item}
						</button>
					{/if}
				{/each}
				<button
					type="button"
					class="border-rule text-ink cursor-pointer rounded-sm border px-2 py-1 text-sm disabled:cursor-default disabled:opacity-40"
					disabled={table.page >= totalPages}
					onclick={() => onPage(table.page + 1)}
				>
					Próxima
				</button>
			</nav>
		{/if}
	</div>
{/if}
