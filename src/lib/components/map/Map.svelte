<!--
  O mapa. Dono da instância do MapLibre.

  ## A ponte imperativo → reativo

  MapLibre é imperativo; Svelte é reativo. A instância é criada **uma vez** e
  daí em diante cada preocupação tem seu próprio `$effect` pequeno e nomeado —
  dados de ponto, células de densidade, coroplético, visibilidade do modo, foco,
  tema. Nenhum efeito recria fonte ou camada; eles só empurram dado ou trocam
  uma propriedade. É o oposto do `$effect` gigante que rerroda tudo.

  Handlers de evento leem props direto (em runes, prop lida é sempre a atual),
  então não existe aqui o cinturão de `useRef` que o `IncidentMap.tsx` precisava
  para não fechar sobre dado velho.

  ## Carga tardia (AC-8)

  `maplibre-gl`, seu CSS e o GeoJSON de bairros entram por `import()`/`fetch`
  dentro do `onMount`. Importar este componente não arrasta o WebGL para o chunk
  de entrada.

  ## Densidade

  A query da densidade vive aqui porque o `cell` depende do zoom, e o zoom só o
  mapa conhece (AC-3). Ela é pedida **sem bbox** — cidade inteira, que é o caso
  normal e era exatamente o que o gate do React tratava como inválido.
-->
<script lang="ts">
	import { mount, onMount, unmount } from 'svelte';
	import { base } from '$app/paths';
	// Type-only: erased at build time, so it does NOT pull MapLibre into any
	// chunk. The runtime import is the dynamic one inside onMount (AC-8).
	import type { GeoJSONSource, Map as MapLibreMap, Popup as MapLibrePopup } from 'maplibre-gl';
	// Static on purpose — see the note at the dynamic import below.
	import 'maplibre-gl/dist/maplibre-gl.css';
	// Ver `setWorkerUrl` abaixo: sem isto o worker 404 em produção.
	import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

	import type { NeighborhoodDataItem, OccurrenceQueryParams } from '$lib/data/api-types';
	import type { Incident } from '$lib/data/ui-types';
	import { transformOccurrences } from '$lib/data/transformers';
	import { neighborhoodCentroids } from '$lib/map/neighborhoods';
	import type { Mode } from '$lib/viz/colors';
	import { applyChoroplethCounts, type GeoJsonLike } from '$lib/map/choropleth';
	import { cellForZoom, createDensityQuery } from '$lib/query/density';
	import { familyIcons } from '$lib/viz/icons';
	import { MAP_STYLES, type MapStyleKey } from '$lib/state/mapTheme.svelte';
	import { createByNeighborhoodQuery, createMapPointsQuery } from '$lib/query/occurrences';
	import { compareGrids, summarize } from '$lib/data/comparison';

	import Legend from './Legend.svelte';
	import Timeline from './Timeline.svelte';
	import ComparePanel from './ComparePanel.svelte';
	import Curtain from './Curtain.svelte';

	import PopupCard from './Popup.svelte';
	import {
		LAYERS_BY_MODE,
		LAYER_CLUSTERS,
		LAYER_POINTS,
		SOURCE_HEAT,
		SOURCE_HOODS,
		SOURCE_POINTS,
		filterBySeverity,
		SEVERITIES,
		type Severity,
		mapLayers,
		clusterIcons,
		SOURCE_ANNOTATIONS,
		LAYER_HIGHLIGHT,
		SOURCE_DIFF,
		SOURCE_HEAT_A,
		SOURCE_HEAT_B,
		LAYER_DIFF,
		LAYER_CURTAIN_A,
		LAYER_CURTAIN_B,
		toDiffGeoJSON,
		toAnnotationsGeoJSON,
		themePaint,
		toHeatGeoJSON,
		toPointsGeoJSON
	} from './layers';
	import {
		DEFAULT_VIEWPORT,
		cameraFor,
		persistMapState,
		prefersReducedMotion,
		readStoredMode,
		readStoredViewport,
		resolveMode,
		resolveViewport,
		shouldFly,
		type DisplayMode,
		type FocusRequest,
		type Viewport
	} from './mapState';

	interface Props {
		/** Filtros do recorte atual. Vão inteiros para as três requisições (AC-15). */
		params?: OccurrenceQueryParams;
		/** Modo vindo da URL — vence o localStorage (AC-9). */
		urlMode?: string | null;
		/** Viewport vinda da URL, quando existir. */
		urlViewport?: Viewport | null;
		/** Recorte da página, para a linha do tempo saber que meses percorrer. */
		rangeStart?: Date;
		rangeEnd?: Date;
		/** Pedido de foco de fora do mapa. Objeto novo = voa de novo (AC-12). */
		focus?: FocusRequest | null;
		/** Id da ocorrência a destacar com um anel (veio da tabela). */
		highlightId?: string | null;
		/** Período A da comparação (o "antes"). `null` = não escolhido. */
		compareA?: { initialdate: string; finaldate: string } | null;
		/** Período B da comparação (o "depois"). */
		compareB?: { initialdate: string; finaldate: string } | null;
		onCompareChange?: (
			a: { initialdate: string; finaldate: string } | null,
			b: { initialdate: string; finaldate: string } | null
		) => void;
		/**
		 * Pedido de foco por NOME de bairro, vindo de fora (o gráfico de bairros).
		 * O mapa é quem sabe os centroides, então quem chama manda só o nome.
		 * Mesma regra de identidade do `focus`: objeto novo = voa de novo.
		 */
		focusNeighborhood?: { name: string } | null;
		theme?: Mode;
		/** Preferência de tema do mapa: `auto` segue a página. */
		mapThemePref?: 'auto' | Mode;
		onMapThemeChange?: (pref: 'auto' | Mode) => void;
		/**
		 * URL do basemap, já resolvida (estilo escolhido + modo efetivo). Todos os
		 * estilos são keyless do OpenFreeMap — custo R$0 é lei (ADR-005).
		 */
		styleUrl: string;
		mapStyle?: MapStyleKey;
		onMapStyleChange?: (key: MapStyleKey) => void;
		onModeChange?: (mode: DisplayMode) => void;
		onIncidentSelect?: (incident: Incident) => void;
	}

	// Default estável: um literal aqui viraria um objeto novo a cada leitura da
	// prop, e com ele um `setOptions` desnecessário por render.
	const NO_PARAMS: OccurrenceQueryParams = {};

	let {
		params = NO_PARAMS,
		urlMode = null,
		urlViewport = null,
		rangeStart,
		rangeEnd,
		focus = null,
		highlightId = null,
		compareA = null,
		compareB = null,
		onCompareChange,
		focusNeighborhood = null,
		theme = 'light',
		mapThemePref = 'auto',
		onMapThemeChange,
		styleUrl,
		mapStyle = 'minimo',
		onMapStyleChange,
		onModeChange,
		onIncidentSelect
	}: Props = $props();

	const NEIGHBORHOODS_URL = `${base}/bairros-rio.geojson`;
	const VIEWPORT_DEBOUNCE_MS = 300;

	let container: HTMLDivElement | undefined = $state();
	let map: MapLibreMap | null = null;
	let maplibre: typeof import('maplibre-gl') | null = null;

	let ready = $state(false);
	let error = $state<string | null>(null);
	let hoodsError = $state<string | null>(null);

	let displayMode = $state<DisplayMode>('pontos');
	let zoom = $state(DEFAULT_VIEWPORT.zoom);
	let hoodsGeo = $state<GeoJsonLike | null>(null);
	let hoodQuery = $state('');

	/**
	 * Janela da linha do tempo. `null` = desligada, e o mapa usa o recorte cheio.
	 * Escopa **só o mapa**: lede, figuras e tabela seguem o período inteiro.
	 */
	let timeWindow = $state<{ initialdate: string; finaldate: string } | null>(null);



	/**
	 * Gravidades acesas na legenda. Conjunto cheio = tudo visível, que é o
	 * estado inicial. O corte acontece no DADO (ver `filterBySeverity`), não na
	 * camada — senão o hexágono contaria ocorrências invisíveis.
	 */
	let activeSeverities = $state<Set<Severity>>(new Set(SEVERITIES));

	function toggleSeverity(severity: Severity) {
		const next = new Set(activeSeverities);
		if (next.has(severity)) next.delete(severity);
		else next.add(severity);
		// Desligar tudo deixaria o mapa vazio sem explicação; religa tudo.
		activeSeverities = next.size === 0 ? new Set(SEVERITIES) : next;
	}

	// --- Dados ------------------------------------------------------------

	/** Params do mapa: o recorte da página, com a janela da timeline por cima. */
	const mapParams = $derived(timeWindow ? { ...params, ...timeWindow } : params);

	const points = createMapPointsQuery(() => mapParams);

	/**
	 * Modo comparar: DUAS densidades, uma por período, pedidas com o **mesmo
	 * `cell`** — senão as células não casam e a diferença é lixo.
	 *
	 * Os períodos vêm de fora (`compareA`/`compareB`), não são deduzidos: o
	 * leitor escolhe os dois. A versão anterior travava em "o anterior de mesma
	 * duração", que atende um caso e nega todos os outros.
	 */
	/**
	 * Célula FIXA na comparação, não a do zoom.
	 *
	 * Se o `cell` acompanhasse o zoom, a unidade de análise mudaria enquanto o
	 * leitor navega: as células se juntariam, os deltas somariam diferente, e a
	 * escala da rampa (que sai do maior movimento observado) mudaria de sentido
	 * embaixo dele. Comparação precisa de balde estável — aproximar tem que
	 * revelar detalhe, não reescrever o resultado.
	 */
	const COMPARE_CELL = 0.01;

	/** "12/06/26 – 13/07/26" — o rótulo de cada lado da cortina diz as DATAS. */
	function periodLabel(p: { initialdate: string; finaldate: string }) {
		const fmt = (iso: string) => {
			const [y, m, d] = iso.split('-');
			return `${d}/${m}/${y.slice(2)}`;
		};
		return `${fmt(p.initialdate)} – ${fmt(p.finaldate)}`;
	}

	/** Qual leitura da comparação está na tela. */
	let compareView = $state<'cortina' | 'diferenca'>('cortina');
	/** Posição do divisor da cortina, 0–1 da largura do mapa. */
	let curtain = $state(0.5);
	const densityA = createDensityQuery(
		() => ({ ...params, ...(compareA ?? {}), cell: COMPARE_CELL }),
		() => displayMode === 'comparar' && compareA !== null
	);
	const densityB = createDensityQuery(
		() => ({ ...params, ...(compareB ?? {}), cell: COMPARE_CELL }),
		() => displayMode === 'comparar' && compareB !== null
	);

	/**
	 * Pontos crus de cada período — a cortina desenha CAMPO DE CALOR, e campo de
	 * calor pede ponto cru: alimentar com a grade agregada produz reticulado
	 * (ver a nota em `heatmapWeight`). A grade continua sendo a entrada da
	 * *diferença*, onde ela é a unidade de análise e não um artefato.
	 */
	const pointsA = createMapPointsQuery(
		() => ({ ...params, ...(compareA ?? {}) }),
		() => displayMode === 'comparar' && compareView === 'cortina' && compareA !== null
	);
	const pointsB = createMapPointsQuery(
		() => ({ ...params, ...(compareB ?? {}) }),
		() => displayMode === 'comparar' && compareView === 'cortina' && compareB !== null
	);
	const incidentsA = $derived(transformOccurrences(pointsA.data?.data ?? []));
	const incidentsB = $derived(transformOccurrences(pointsB.data?.data ?? []));

	const diffCells = $derived(
		compareGrids(densityA.data?.features, densityB.data?.features)
	);
	const diffSummary = $derived(summarize(diffCells));


	// Sem gate de modo: a anotação editorial dos bairros de topo usa este
	// agregado em TODO modo, não só no coroplético.
	const hoods = createByNeighborhoodQuery(() => params);

	const allIncidents = $derived(transformOccurrences(points.data?.data ?? []));
	/** O que o mapa desenha: já cortado pelas gravidades acesas na legenda. */
	const incidents = $derived(filterBySeverity(allIncidents, activeSeverities));
	// Os centroides vêm do conjunto INTEIRO: esconder "sem vítimas" não pode
	// remover bairros da busca.
	const centroids = $derived(neighborhoodCentroids(allIncidents));
	const hoodRows = $derived<NeighborhoodDataItem[]>(hoods.data?.data ?? []);

	/** GeoJSON já com `cz_step`/`cz_count`, e o relatório da junção junto. */
	const choropleth = $derived(
		hoodsGeo ? applyChoroplethCounts(hoodsGeo, hoodRows) : null
	);

	// --- Popup ------------------------------------------------------------

	let activePopup: MapLibrePopup | null = null;
	let activeCard: Record<string, unknown> | null = null;

	/** Desmonta o componente do popup antes de tirar o popup — nada de árvore órfã. */
	function closePopup() {
		const card = activeCard;
		const popup = activePopup;
		activeCard = null;
		activePopup = null;
		if (card) unmount(card);
		popup?.remove();
	}

	function openPopup(incident: Incident, coordinates: [number, number]) {
		if (!map || !maplibre) return;
		closePopup();

		const host = document.createElement('div');
		const popup = new maplibre.Popup({ closeButton: true, closeOnClick: true, maxWidth: '320px' })
			.setLngLat(coordinates)
			.setDOMContent(host)
			.addTo(map);

		const card = mount(PopupCard, {
			target: host,
			props: {
				incident,
				theme,
				onDetails: onIncidentSelect
					? (selected: Incident) => {
							onIncidentSelect?.(selected);
							// Fecha fora do próprio handler de clique.
							queueMicrotask(() => popup.remove());
						}
					: undefined
			}
		});

		popup.on('close', () => {
			if (activeCard === card) {
				unmount(card);
				activeCard = null;
				activePopup = null;
			}
		});

		activeCard = card;
		activePopup = popup;
	}

	// --- Câmera -----------------------------------------------------------

	function flyToPoint(target: FocusRequest) {
		if (!map) return;
		const move = cameraFor(target, map.getZoom(), prefersReducedMotion());
		// `prefers-reduced-motion` é checado ANTES de animar (AC-13): sem
		// animação, a câmera salta.
		if (move.animate) {
			map.flyTo({ center: move.center, zoom: move.zoom });
		} else {
			map.jumpTo({ center: move.center, zoom: move.zoom });
		}
	}

	function goToNeighborhood(name: string) {
		const target = centroids.find(
			(candidate) => candidate.neighborhood.toLowerCase() === name.trim().toLowerCase()
		);
		if (!target) return;
		flyToPoint({ lng: target.center[0], lat: target.center[1] });
	}

	// Foco por nome de bairro (clique no gráfico de bairros). Compara a
	// identidade do pedido, não o nome: pedir o mesmo bairro duas vezes é um
	// pedido novo e tem que voar de novo — mesma regra do AC-12.
	let handledHood: { name: string } | null = null;
	$effect(() => {
		if (!ready || !focusNeighborhood || handledHood === focusNeighborhood) return;
		handledHood = focusNeighborhood;
		goToNeighborhood(focusNeighborhood.name);
	});

	function setMode(next: DisplayMode) {
		displayMode = next;
		onModeChange?.(next);
	}

	// --- Ciclo de vida ----------------------------------------------------

	onMount(() => {
		let disposed = false;
		let debounce: ReturnType<typeof setTimeout> | undefined;

		displayMode = resolveMode(urlMode, readStoredMode());
		const viewport = resolveViewport(urlViewport, readStoredViewport());
		zoom = viewport.zoom;

		(async () => {
			try {
				// AC-8: o WebGL entra só aqui — este `import()` é o que mantém os
				// ~956 kB do MapLibre fora do chunk de entrada (verificado no build).
				//
				// O CSS, ao contrário, é importado estaticamente no topo deste
				// arquivo. Dinâmico, ele era processado pelas duas passadas do build
				// (cliente e SSR) e emitia DUAS cópias de 83 kB no diretório de
				// assets, diferindo só em prefixo `-webkit-`; uma ficava órfã, sem
				// nada referenciando — peso morto no deploy. Estático, o CSS segue
				// este componente para o chunk da rota (onde já ia parar) e sai uma
				// cópia só.
				const module = await import('maplibre-gl');
				if (disposed || !container) return;
				maplibre = module;

				// O MapLibre monta a URL do worker em runtime, a partir do
				// `import.meta.url` do próprio bundle:
				//   new URL('./maplibre-gl-worker.mjs', import.meta.url)
				// Padrão dinâmico demais para o Vite analisar, então ele nunca emite
				// o arquivo — e no build de produção o worker dá 404 em
				//   /_app/immutable/chunks/maplibre-gl-worker.mjs
				// A falha é silenciosa do pior jeito, a mesma do `optimizeDeps` no
				// dev: o canvas é criado, nenhum erro dispara, nenhum tile é
				// decodificado, e o mapa fica em "Carregando o mapa…" para sempre.
				// O `?url` faz o Vite emitir o worker como asset de verdade, com o
				// hash e o `paths.base` corretos.
				module.setWorkerUrl(workerUrl);

				const instance = new module.Map({
					container,
					style: styleUrl,
					center: viewport.center,
					zoom: viewport.zoom,
					attributionControl: { compact: true }
				});
				map = instance;

				instance.addControl(new module.NavigationControl(), 'top-right');
				instance.addControl(new module.FullscreenControl(), 'top-right');

				instance.on('load', () => {
					addSourcesAndLayers(instance);
					ready = true;
					error = null;
				});

				// AC-14: o mapa falha sozinho. O erro fica contido neste componente;
				// o resto da página não sabe nem se importa.
				instance.on('error', (event) => {
					console.error('MapLibre:', event.error ?? event);
					error = 'Não foi possível carregar o mapa.';
				});

				const persist = () => {
					if (debounce) clearTimeout(debounce);
					debounce = setTimeout(() => {
						if (!map) return;
						const center = map.getCenter();
						zoom = map.getZoom();
						persistMapState(displayMode, { center: [center.lng, center.lat], zoom });
					}, VIEWPORT_DEBOUNCE_MS);
				};
				// A cortina é posição de TELA: mover ou aproximar muda qual meridiano
			// está sob ela.
			instance.on('move', () => applyCurtain(instance));
			instance.on('moveend', persist);
				instance.on('zoomend', persist);
			} catch (cause) {
				console.error('Falha ao carregar o mapa:', cause);
				error = 'Não foi possível carregar o mapa.';
			}
		})();

		return () => {
			disposed = true;
			if (debounce) clearTimeout(debounce);
			closePopup();
			map?.remove();
			map = null;
			ready = false;
		};
	});

	/**
	 * Registra os ícones quadrados da ocorrência individual.
	 *
	 * Tem que rodar ANTES de adicionar a camada `symbol` que os referencia, e de
	 * novo a cada troca de tema — as cores mudam, e `setStyle` limpa o registro
	 * de imagens junto com as camadas.
	 */
	function ensureIcons(instance: MapLibreMap, mode: Mode) {
		for (const [id, image] of [...familyIcons(mode), ...clusterIcons(mode)]) {
			if (instance.hasImage(id)) instance.removeImage(id);
			instance.addImage(id, image, { pixelRatio: 2 });
		}
	}

	function addSourcesAndLayers(instance: MapLibreMap) {
		ensureIcons(instance, theme);
		instance.addSource(SOURCE_POINTS, {
			type: 'geojson',
			data: toPointsGeoJSON(incidents),
			cluster: true,
			clusterMaxZoom: 14,
			clusterRadius: 50
		});

		// Sem `cluster`, de propósito: esta é a fonte do campo de calor, e um
		// heatmap sobre fonte clusterizada enxerga bolhas de cluster em vez de
		// ocorrências.
		instance.addSource(SOURCE_HEAT, {
			type: 'geojson',
			data: toHeatGeoJSON(incidents)
		});

		instance.addSource(SOURCE_HEAT_A, {
			type: 'geojson',
			data: toHeatGeoJSON(incidentsA)
		});

		instance.addSource(SOURCE_HEAT_B, {
			type: 'geojson',
			data: toHeatGeoJSON(incidentsB)
		});

		instance.addSource(SOURCE_DIFF, {
			type: 'geojson',
			data: toDiffGeoJSON(diffCells)
		});

		instance.addSource(SOURCE_ANNOTATIONS, {
			type: 'geojson',
			data: toAnnotationsGeoJSON(hoodRows, centroids)
		});

		instance.addSource(SOURCE_HOODS, {
			type: 'geojson',
			data: choropleth?.data ?? { type: 'FeatureCollection', features: [] }
		});

		for (const layer of mapLayers(theme)) {
			instance.addLayer(layer as never);
		}

		instance.on('click', LAYER_CLUSTERS, async (event) => {
			const feature = instance.queryRenderedFeatures(event.point, {
				layers: [LAYER_CLUSTERS]
			})[0];
			const clusterId = feature?.properties?.cluster_id;
			if (clusterId == null || feature.geometry.type !== 'Point') return;
			const source = instance.getSource<GeoJSONSource>(SOURCE_POINTS);
			try {
				const target = await source?.getClusterExpansionZoom(clusterId as number);
				if (target != null) {
					instance.easeTo({
						center: feature.geometry.coordinates as [number, number],
						zoom: target,
						animate: !prefersReducedMotion()
					});
				}
			} catch {
				/* expansão indisponível — o clique simplesmente não faz nada */
			}
		});

		instance.on('click', LAYER_POINTS, (event) => {
			const feature = event.features?.[0];
			if (!feature || feature.geometry.type !== 'Point') return;
			const incident = incidents.find((candidate) => candidate.id === feature.properties?.id);
			if (!incident) return;
			openPopup(incident, feature.geometry.coordinates as [number, number]);
		});

		for (const layer of [LAYER_CLUSTERS, LAYER_POINTS]) {
			instance.on('mouseenter', layer, () => {
				instance.getCanvas().style.cursor = 'pointer';
			});
			instance.on('mouseleave', layer, () => {
				instance.getCanvas().style.cursor = '';
			});
		}
	}

	function setData(sourceId: string, data: unknown) {
		map?.getSource<GeoJSONSource>(sourceId)?.setData(data as never);
	}

	// --- Efeitos: um por preocupação --------------------------------------

	// Pontos.
	$effect(() => {
		if (!ready) return;
		setData(SOURCE_POINTS, toPointsGeoJSON(incidents));
	});

	// Células de densidade — AC-1: a camada é alimentada pela grade da API.
	// O peso é renormalizado pela célula mais cheia deste recorte: um teto fixo
	// fazia o heatmap sumir quando as contagens eram baixas (ver layers.ts).
	$effect(() => {
		if (!ready || !map) return;
		setData(SOURCE_HEAT, toHeatGeoJSON(incidents));
	});

	// Células de diferença e campos de calor da cortina (modo comparar).
	$effect(() => {
		if (!ready) return;
		setData(SOURCE_DIFF, toDiffGeoJSON(diffCells));
		setData(SOURCE_HEAT_A, toHeatGeoJSON(incidentsA));
		setData(SOURCE_HEAT_B, toHeatGeoJSON(incidentsB));
	});

	/**
	 * A cortina: converte a posição do divisor (0–1 da tela) para uma LONGITUDE e
	 * filtra as duas camadas por ela. Recalcula em `move`/`zoom` — o divisor fica
	 * parado na tela e é o meridiano que acompanha o mapa por baixo.
	 */
	function applyCurtain(instance: MapLibreMap) {
		if (!instance.getLayer(LAYER_CURTAIN_A)) return;
		const width = instance.getCanvas().clientWidth;
		const lng = instance.unproject([width * curtain, 0]).lng;
		instance.setFilter(LAYER_CURTAIN_A, ['<', ['get', 'lng'], lng] as never);
		instance.setFilter(LAYER_CURTAIN_B, ['>=', ['get', 'lng'], lng] as never);
	}

	$effect(() => {
		curtain;
		displayMode;
		compareView;
		if (!ready || !map) return;
		applyCurtain(map);
	});

	// Anel de destaque: acende só a ocorrência pedida pela tabela.
	$effect(() => {
		if (!ready || !map) return;
		if (map.getLayer(LAYER_HIGHLIGHT)) {
			map.setFilter(LAYER_HIGHLIGHT, ['==', ['get', 'id'], highlightId ?? ''] as never);
		}
	});

	// Anotação editorial: os bairros de topo, nomeados sobre o mapa.
	$effect(() => {
		if (!ready) return;
		setData(SOURCE_ANNOTATIONS, toAnnotationsGeoJSON(hoodRows, centroids));
	});

	// Coroplético.
	$effect(() => {
		if (!ready || !choropleth) return;
		setData(SOURCE_HOODS, choropleth.data);
	});

	// Junção por nome é frágil: quando falha, falha em silêncio e o mapa fica
	// quase vazio. Registrar o número de não-casados é o que torna isso visível.
	$effect(() => {
		const join = choropleth?.join;
		if (!join || hoodRows.length === 0) return;
		if (join.unmatchedPolygons.length > 0 || join.unmatchedRows.length > 0) {
			console.info(
				`[coroplético] ${join.unmatchedPolygons.length} polígonos sem dado, ` +
					`${join.unmatchedRows.length} bairros do breakdown sem polígono`,
				{ polygons: join.unmatchedPolygons, rows: join.unmatchedRows }
			);
		}
	});

	// Visibilidade por modo + persistência.
	//
	// ⚠️ Esta é a ÚNICA autoridade sobre visibilidade de camada. Havia um segundo
	// efeito cuidando só do modo comparar, e os dois disputavam as mesmas
	// camadas: dependendo de qual rodasse por último, os círculos da diferença
	// continuavam desenhados por cima da cortina. Dentro de `comparar`, a leitura
	// escolhida entra no cálculo aqui.
	$effect(() => {
		if (!ready || !map) return;
		const shown = new Set(
			displayMode === 'comparar'
				? compareView === 'cortina'
					? [LAYER_CURTAIN_A, LAYER_CURTAIN_B]
					: [LAYER_DIFF]
				: LAYERS_BY_MODE[displayMode]
		);
		for (const layer of Object.values(LAYERS_BY_MODE).flat()) {
			if (map.getLayer(layer)) {
				map.setLayoutProperty(layer, 'visibility', shown.has(layer) ? 'visible' : 'none');
			}
		}
		if (displayMode !== 'pontos') closePopup();
		const center = map.getCenter();
		persistMapState(displayMode, { center: [center.lng, center.lat], zoom: map.getZoom() });
	});

	// Polígonos: baixados na primeira vez que o coroplético é pedido (AC-8).
	$effect(() => {
		if (displayMode !== 'coropletico' || hoodsGeo || hoodsError) return;
		let cancelled = false;
		(async () => {
			try {
				const response = await fetch(NEIGHBORHOODS_URL);
				if (!response.ok) throw new Error(`HTTP ${response.status}`);
				const geo = (await response.json()) as GeoJsonLike;
				if (!cancelled) hoodsGeo = geo;
			} catch (cause) {
				console.error('Polígonos de bairro:', cause);
				if (!cancelled) {
					hoodsError = 'Os polígonos de bairro não estão disponíveis nesta instalação.';
				}
			}
		})();
		return () => {
			cancelled = true;
		};
	});

	// Foco externo. Compara **identidade** do pedido, nunca as coordenadas:
	// pedir de novo o mesmo ponto tem que voar de novo (AC-12).
	let handledFocus: FocusRequest | null = null;
	$effect(() => {
		const request = focus;
		if (!ready || !shouldFly(handledFocus, request)) return;
		handledFocus = request ?? null;
		if (request) flyToPoint(request);
	});

	// Tema: o WebGL não lê CSS var, então a troca é explícita — e vem das mesmas
	// constantes que a legenda usa (AC-5).
	//
	// O basemap troca junto, e `setStyle` **descarta todas as fontes e camadas**
	// que adicionamos — daí a reconstrução no `styledata`. O último tema aplicado
	// fica guardado porque sem essa guarda o efeito reentraria a cada repintura e
	// trocaria o estilo em laço.
	let appliedStyle: string | null = null;
	let appliedTheme: Mode | null = null;

	$effect(() => {
		if (!ready || !map) return;
		const instance = map;
		const next = theme;
		const nextStyle = styleUrl;

		// Trocar de basemap OU de tema pede o mesmo caminho: `setStyle` descarta
		// tudo o que adicionamos, então fontes, camadas e ícones voltam no
		// `styledata`.
		if (appliedStyle !== null && (appliedStyle !== nextStyle || appliedTheme !== next)) {
			appliedTheme = next;
			appliedStyle = nextStyle;
			closePopup();
			instance.setStyle(nextStyle);
			instance.once('styledata', () => {
				// `addSourcesAndLayers` já chama `ensureIcons` com o tema corrente.
				addSourcesAndLayers(instance);
				// As fontes voltam vazias; reempurrar aqui evita o mapa piscar sem
				// dado enquanto os efeitos acima não reagem.
				setData(SOURCE_POINTS, toPointsGeoJSON(incidents));
				setData(SOURCE_HEAT, toHeatGeoJSON(incidents));
				setData(SOURCE_DIFF, toDiffGeoJSON(diffCells));
				setData(SOURCE_ANNOTATIONS, toAnnotationsGeoJSON(hoodRows, centroids));
				if (choropleth) setData(SOURCE_HOODS, choropleth.data);
				const shown = new Set(LAYERS_BY_MODE[displayMode]);
				for (const layer of Object.values(LAYERS_BY_MODE).flat()) {
					if (instance.getLayer(layer)) {
						instance.setLayoutProperty(
							layer,
							'visibility',
							shown.has(layer) ? 'visible' : 'none'
						);
					}
				}
			});
			return;
		}

		appliedTheme = next;
		appliedStyle = nextStyle;
		for (const [layer, property, value] of themePaint(next)) {
			if (instance.getLayer(layer)) {
				instance.setPaintProperty(layer, property as never, value as never);
			}
		}
	});

	const modeLabels: { value: DisplayMode; label: string; hint: string }[] = [
		{ value: 'pontos', label: 'Pontos', hint: 'Ocorrências e agrupamentos' },
		{ value: 'heatmap', label: 'Densidade', hint: 'Concentração no território' },
		{ value: 'coropletico', label: 'Bairros', hint: 'Ocorrências por bairro' },
		{ value: 'comparar', label: 'Comparar', hint: 'Este período contra o anterior' }
	];

	const caption = $derived(
		displayMode === 'heatmap'
			? 'Concentração de ocorrências no período. Aproxime para detalhar a célula.'
			: displayMode === 'coropletico'
				? 'Ocorrências por bairro no período. Bairro tracejado é bairro sem dado.'
				: 'Clique num ponto para ver a ocorrência.'
	);
</script>

<section aria-label="Mapa de ocorrências">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<p class="max-w-prose text-sm text-ink-muted dark:text-ink-muted-dark">{caption}</p>

		<div class="flex flex-wrap items-center gap-3">
			<!-- `<select>` nativo, não `<input list>` + `<datalist>`.
			     O datalist mostrava a CONTAGEM (o texto da option) em vez do nome do
			     bairro, não parecia um campo de escolha, e escolher um item não
			     movia o mapa — o `change` de um input com datalist não é confiável
			     entre navegadores. Um select resolve os três de uma vez: mostra o
			     rótulo certo, se anuncia como escolha, e dispara `change` na hora. -->
			<label class="flex items-center gap-1.5 text-xs">
				<span class="text-ink-muted">Ir para bairro</span>
				<select
					bind:value={hoodQuery}
					onchange={() => goToNeighborhood(hoodQuery)}
					disabled={centroids.length === 0}
					class="w-52 border border-rule bg-surface px-2 py-1 text-ink disabled:opacity-50"
				>
					<option value="">
						{centroids.length === 0 ? 'Sem bairros no recorte' : 'Selecione um bairro…'}
					</option>
					{#each centroids as centroid (centroid.neighborhood)}
						<option value={centroid.neighborhood}>
							{centroid.neighborhood} ({centroid.count})
						</option>
					{/each}
				</select>
			</label>

			<!-- Tema DO MAPA, independente do da página. O basemap é imagem, não
			     interface: quem lê no escuro nem sempre quer o mapa escuro, e o
			     inverso também vale. `auto` é o padrão e mantém o comportamento
			     antigo. -->
			<label class="flex items-center gap-1.5 text-xs">
				<span class="text-ink-muted">Base</span>
				<select
					class="rounded-sm border border-rule bg-surface px-2 py-1 text-ink"
					value={mapStyle}
					onchange={(e) => onMapStyleChange?.(e.currentTarget.value as MapStyleKey)}
				>
					{#each Object.entries(MAP_STYLES) as [key, entry] (key)}
						<option value={key}>{entry.label}</option>
					{/each}
				</select>
			</label>

			<label class="flex items-center gap-1.5 text-xs">
				<span class="text-ink-muted">Tema</span>
				<select
					class="rounded-sm border border-rule bg-surface px-2 py-1 text-ink"
					value={mapThemePref}
					onchange={(e) => onMapThemeChange?.(e.currentTarget.value as 'auto' | Mode)}
				>
					<option value="auto">Igual à página</option>
					<option value="light">Claro</option>
					<option value="dark">Escuro</option>
				</select>
			</label>

			<fieldset class="flex items-center gap-0 border border-rule dark:border-rule-dark">
				<legend class="sr-only">Modo de exibição do mapa</legend>
				{#each modeLabels as option (option.value)}
					<label
						title={option.hint}
						class="cursor-pointer px-2.5 py-1 text-xs has-checked:bg-surface-sunk has-checked:text-ink dark:has-checked:bg-surface-sunk-dark dark:has-checked:text-ink-dark"
					>
						<input
							type="radio"
							name="cz-map-mode"
							class="sr-only"
							value={option.value}
							checked={displayMode === option.value}
							onchange={() => setMode(option.value)}
						/>
						{option.label}
					</label>
				{/each}
			</fieldset>
		</div>
	</div>

	<div class="relative mt-3 h-[30rem] border border-rule lg:h-[34rem]">
		<!-- `h-full w-full`, NOT `absolute inset-0`.
		     MapLibre stamps `.maplibregl-map` on this element, and its stylesheet
		     ships with no `@layer` at all. Unlayered CSS beats layered CSS, and
		     Tailwind v4 puts utilities in `@layer utilities` — so
		     `.maplibregl-map{position:relative}` overrides `.absolute`, `inset-0`
		     stops resolving to anything, and the element collapses to height 0.
		     The map then renders into a 0-tall box: no error, no "loading" state,
		     just an empty frame. Sizing by height instead of by inset sidesteps
		     the whole cascade fight. -->
		<div bind:this={container} class="h-full w-full"></div>

		{#if displayMode === 'comparar' && compareView === 'cortina' && ready && !error && compareA && compareB}
			<Curtain
				position={curtain}
				onPositionChange={(value) => (curtain = value)}
				leftLabel={periodLabel(compareA)}
				rightLabel={periodLabel(compareB)}
			/>
		{/if}


		{#if !ready && !error}
			<p
				class="absolute inset-0 flex items-center justify-center bg-surface-sunk text-sm text-ink-muted dark:bg-surface-sunk-dark dark:text-ink-muted-dark"
			>
				Carregando o mapa…
			</p>
		{/if}

		{#if error}
			<!-- AC-14: o mapa mostra o próprio erro; a página segue utilizável. -->
			<p
				role="status"
				class="absolute inset-0 flex items-center justify-center bg-surface-sunk p-4 text-center text-sm text-ink-muted dark:bg-surface-sunk-dark dark:text-ink-muted-dark"
			>
				{error} O resto da página continua funcionando.
			</p>
		{/if}
	</div>

	{#if displayMode === 'coropletico' && hoodsError}
		<p role="status" class="mt-2 text-xs text-ink-muted dark:text-ink-muted-dark">
			{hoodsError}
		</p>
	{/if}

	{#if displayMode === 'comparar'}
		<ComparePanel
			a={compareA}
			b={compareB}
			onChange={(a, b) => onCompareChange?.(a, b)}
			summary={compareA && compareB ? diffSummary : null}
			view={compareView}
			onViewChange={(v) => (compareView = v)}
			loading={densityA.isLoading || densityB.isLoading || pointsA.isLoading || pointsB.isLoading}
			failed={Boolean(densityA.error || densityB.error)}
			{theme}
		/>
	{/if}

	{#if rangeStart && rangeEnd}
		<Timeline {rangeStart} {rangeEnd} onWindowChange={(w) => (timeWindow = w)} />
	{/if}

	<Legend mode={displayMode} {theme} {activeSeverities} onToggleSeverity={toggleSeverity} />
</section>
