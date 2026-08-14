<script lang="ts">
	/**
	 * A camada 2 inteira: as quatro figuras e as queries que as alimentam.
	 *
	 * As figuras são componentes burros (recebem linhas prontas e o estado do
	 * dado); **este** é o único que fala com a API. Assim cada figura é
	 * renderizável e testável sem `QueryClient`, e a rota liga a camada inteira
	 * numa linha:
	 *
	 * ```svelte
	 * <Figures
	 *   {params}
	 *   selectedTypes={filters.value.incidentTypes}
	 *   onToggleType={(type) =>
	 *     filters.set({ ...filters.value, incidentTypes: toggleType(filters.value.incidentTypes, type) })}
	 * />
	 * ```
	 *
	 * É o `filters.set` que grava o tipo na URL (spec 04-figures AC-8); sem o
	 * callback as barras de tipo ficam inertes, sem parecerem clicáveis.
	 *
	 * **Fonte dos números.** Tendência, bairro e tipo vêm dos agregados do
	 * dataset inteiro do recorte, então batem com o lede. Bairro e tipo mantêm o
	 * fallback client-side sobre o fetch capado quando o agregado falha de vez —
	 * degradação graciosa herdada do app anterior, e a figura diz que virou
	 * amostra. Um 503 (dado velho) **não** vira fallback: aí o estado honesto é
	 * "desatualizado", não um número de outra fonte.
	 */
	import Trend from './Trend.svelte';
	import Neighborhoods from './Neighborhoods.svelte';
	import Types from './Types.svelte';
	import HourWeekday from './HourWeekday.svelte';
	import {
		createByNeighborhoodQuery,
		createByTypeQuery,
		createMapPointsQuery,
		createTimeseriesQuery,
		granularityForRange,
		MAP_POINTS_TAKE
	} from '$lib/query/figures';
	import { isHardError, resolveDataState } from '$lib/data/dataState';
	import { toTrendPoints } from '$lib/data/timeseries';
	import { aggregateByNeighborhood, neighborhoodDataToRegionData } from '$lib/data/regions';
	import { aggregateByType, typeDataToTypeRank } from '$lib/data/typeRanking';
	import { transformOccurrences } from '$lib/data/transformers';
	import type { StatsQueryParams } from '$lib/data/api-types';
	import type { Mode } from '$lib/viz/colors';

	interface Props {
		params: StatsQueryParams;
		theme?: Mode;
		selectedTypes?: string[];
		onToggleType?: (type: string) => void;
		/** Clique num bairro → o mapa voa até ele. */
		onSelectNeighborhood?: (neighborhood: string) => void;
	}

	let {
		params,
		theme = 'light',
		selectedTypes = [],
		onToggleType,
		onSelectNeighborhood
	}: Props = $props();

	// AC-5: a granularidade acompanha o tamanho do recorte.
	const granularity = $derived(granularityForRange(params));

	const timeseries = createTimeseriesQuery(
		() => params,
		() => granularity
	);
	const byNeighborhood = createByNeighborhoodQuery(() => params);
	const byType = createByTypeQuery(() => params);
	// Mesma chave de cache do mapa: a hora × dia não custa uma requisição a mais.
	const points = createMapPointsQuery(() => params);

	const incidents = $derived(transformOccurrences(points.data?.data ?? []));

	// --- Tendência ---------------------------------------------------------

	const trendPoints = $derived(toTrendPoints(timeseries.data?.data ?? [], granularity));
	const trendState = $derived(
		resolveDataState({
			isLoading: timeseries.isLoading,
			error: timeseries.error,
			hasData: trendPoints.length > 0
		})
	);

	// --- Bairros -----------------------------------------------------------

	const hoodFallback = $derived(isHardError(byNeighborhood.error));
	const hoodRows = $derived(
		hoodFallback
			? aggregateByNeighborhood(incidents)
			: neighborhoodDataToRegionData(byNeighborhood.data?.data ?? [])
	);
	const hoodState = $derived(
		hoodFallback
			? resolveDataState({
					isLoading: points.isLoading,
					error: points.error,
					hasData: hoodRows.length > 0
				})
			: resolveDataState({
					isLoading: byNeighborhood.isLoading,
					error: byNeighborhood.error,
					hasData: hoodRows.length > 0
				})
	);

	// --- Tipos -------------------------------------------------------------

	const typeFallback = $derived(isHardError(byType.error));
	const typeRows = $derived(
		typeFallback ? aggregateByType(incidents) : typeDataToTypeRank(byType.data?.data ?? [])
	);
	const typeState = $derived(
		typeFallback
			? resolveDataState({
					isLoading: points.isLoading,
					error: points.error,
					hasData: typeRows.length > 0
				})
			: resolveDataState({
					isLoading: byType.isLoading,
					error: byType.error,
					hasData: typeRows.length > 0
				})
	);

	// --- Hora × dia --------------------------------------------------------

	const hourState = $derived(
		resolveDataState({
			isLoading: points.isLoading,
			error: points.error,
			hasData: incidents.length > 0
		})
	);
</script>

<!-- Superfícies separadas por fio e espaço, nunca por card flutuante (ADR-003). -->
<div class="flex flex-col gap-8">
	<Trend points={trendPoints} {granularity} state={trendState} {theme} />

	<div class="grid gap-8 border-t border-rule pt-6 lg:grid-cols-2">
		<Neighborhoods
			rows={hoodRows}
			state={hoodState}
			{theme}
			sampled={hoodFallback}
			sampleSize={incidents.length}
			{onSelectNeighborhood}
		/>
		<Types
			rows={typeRows}
			state={typeState}
			{theme}
			selected={selectedTypes}
			onToggle={onToggleType}
			sampled={typeFallback}
			sampleSize={incidents.length}
		/>
	</div>

	<div class="border-t border-rule pt-6">
		<HourWeekday {incidents} state={hourState} {theme} cap={MAP_POINTS_TAKE} />
	</div>
</div>
