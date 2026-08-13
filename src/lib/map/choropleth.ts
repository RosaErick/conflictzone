/**
 * Coroplético por bairro — junção e pintura. **Módulo puro**: sem MapLibre, sem
 * DOM, sem fetch. É o que torna a parte frágil testável sem subir um mapa.
 *
 * ADR-009: os polígonos são um asset estático (data.rio / IPP) e a intensidade
 * vem de `/occurrences/by-neighborhood/`. **A chave da junção é o nome do
 * bairro** — chave frágil: acento, caixa, pontuação, e "Complexo do Alemão"
 * contra "Alemão". Por isso a normalização e a junção moram aqui, numa função
 * pura, e não espalhadas por um `$effect`.
 *
 * Duas regras que o módulo existe para garantir:
 *
 * 1. **"Sem dado" ≠ "zero".** Um bairro ausente do breakdown não vira 0.
 *    Pintar o desconhecido como zero é afirmar o que não se sabe (AC-7).
 * 2. **Falha de junção não é silenciosa.** `unmatchedPolygons` /
 *    `unmatchedRows` saem no resultado para quem chama registrar. Junção quase
 *    vazia é bug de normalização, não "a cidade estava calma".
 */
import { DENSITY_RAMP, SURFACE, type Mode } from '$lib/viz/colors';

/** Propriedade injetada em cada polígono: degrau da rampa, ou ausente. */
export const STEP_PROPERTY = 'cz_step';
/** Propriedade injetada em cada polígono: contagem casada, ou ausente. */
export const COUNT_PROPERTY = 'cz_count';

/** Degrau reservado para "casou com o breakdown, e a contagem é zero". */
export const ZERO_STEP = -1;

/** Opacidade do preenchimento de um bairro **com** dado. */
export const FILL_OPACITY = 0.8;
/** Bairro **sem** dado não é preenchido — o basemap aparece através dele. */
export const NO_DATA_OPACITY = 0;

/** Nomes de propriedade em que o nome do bairro costuma vir (data.rio usa `nome`). */
const NAME_KEYS = ['nome', 'name', 'NOME', 'bairro', 'BAIRRO'] as const;

/**
 * Apelidos observados entre o GeoJSON e o breakdown, já normalizados dos dois
 * lados. Tabela **explícita de propósito**: é dado, é revisável, e é o lugar
 * para onde vai cada não-casado que a gente decidir resolver. Não inventar
 * regra genérica aqui — "Vila" e "Parque" são parte do nome oficial de bairros
 * reais (Vila Isabel, Parque Anchieta), então descascar prefixo às cegas
 * quebraria mais do que conserta.
 */
export const NAME_ALIASES: Record<string, string> = {
	'complexo do alemao': 'alemao',
	'complexo da mare': 'mare'
};

/**
 * Caixa, acento, pontuação e espaço fora. Só isso — normalização agressiva
 * casaria bairros diferentes um com o outro.
 */
export function normalizeNeighborhoodName(name: string): string {
	return name
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

/**
 * Passe de último recurso: "complexo do X" → "X". Só roda quando a chave exata
 * já falhou, então não tem como corromper uma junção que já deu certo.
 */
function stripLeadingQualifier(normalized: string): string | null {
	const match = /^complexo d[aeo] (.+)$/.exec(normalized);
	return match ? match[1] : null;
}

/** Todas as chaves sob as quais um nome pode ser encontrado, em ordem de aposta. */
function candidateKeys(name: string): string[] {
	const base = normalizeNeighborhoodName(name);
	const keys = [base];
	const alias = NAME_ALIASES[base];
	if (alias && alias !== base) keys.push(alias);
	const stripped = stripLeadingQualifier(base);
	if (stripped) keys.push(stripped);
	return keys;
}

export interface NeighborhoodCount {
	neighborhood: string;
	incidents: number;
}

export interface ChoroplethJoin {
	/** Nome original do polígono → contagem casada, ou `null` para "sem dado". */
	counts: Map<string, number | null>;
	/** Maior contagem casada — a escala da rampa. 0 quando nada casou. */
	max: number;
	/** Polígonos sem linha correspondente no breakdown. */
	unmatchedPolygons: string[];
	/** Linhas do breakdown sem polígono correspondente. */
	unmatchedRows: string[];
}

/**
 * Junta contagens a nomes de polígono. Não inventa zero: nome que não casa
 * recebe `null`.
 */
export function joinNeighborhoodCounts(
	polygonNames: readonly string[],
	rows: readonly NeighborhoodCount[]
): ChoroplethJoin {
	// Índice do breakdown por todas as chaves candidatas. Contagens de linhas que
	// colidem na mesma chave são somadas — perder uma seria pior que somá-la.
	const index = new Map<string, number>();
	for (const row of rows) {
		for (const key of candidateKeys(row.neighborhood)) {
			index.set(key, (index.get(key) ?? 0) + row.incidents);
		}
	}

	const counts = new Map<string, number | null>();
	const unmatchedPolygons: string[] = [];
	const usedKeys = new Set<string>();
	let max = 0;

	for (const polygonName of polygonNames) {
		const key = candidateKeys(polygonName).find((candidate) => index.has(candidate));
		if (key === undefined) {
			counts.set(polygonName, null);
			unmatchedPolygons.push(polygonName);
			continue;
		}
		const count = index.get(key)!;
		counts.set(polygonName, count);
		usedKeys.add(key);
		if (count > max) max = count;
	}

	const unmatchedRows = rows
		.filter((row) => !candidateKeys(row.neighborhood).some((key) => usedKeys.has(key)))
		.map((row) => row.neighborhood);

	return { counts, max, unmatchedPolygons, unmatchedRows };
}

/**
 * Degrau da rampa sequencial para uma contagem.
 * `ZERO_STEP` para contagem 0 (casou, e não houve nada); 0…4 para o resto.
 * Mesma regra de balde do `heatmapCellColor` — a legenda é exata, não aproximada.
 */
export function stepForCount(count: number, max: number): number {
	if (count <= 0 || max <= 0) return ZERO_STEP;
	const steps = DENSITY_RAMP.light.length;
	const share = Math.min(1, count / max);
	return Math.max(0, Math.ceil(share * steps) - 1);
}

/**
 * Como um bairro é desenhado. Três estados que **têm** que ser distinguíveis
 * entre si (AC-7):
 *
 * | estado | preenchimento | contorno |
 * |---|---|---|
 * | sem dado | nenhum (basemap aparece) | tracejado |
 * | zero | a superfície, opaca | contínuo |
 * | 1+ | degrau da rampa | contínuo |
 *
 * A distinção de "sem dado" **não é por cor** — é ausência de preenchimento
 * mais um contorno tracejado. Cor nunca é o único indicador (design-system), e
 * inventar um cinza de "sem dado" quebraria a paleta validada.
 */
export interface ChoroplethStyle {
	color: string;
	opacity: number;
	dashed: boolean;
}

export function choroplethStyle(
	count: number | null,
	max: number,
	mode: Mode = 'light'
): ChoroplethStyle {
	if (count === null) {
		return { color: SURFACE[mode], opacity: NO_DATA_OPACITY, dashed: true };
	}
	const step = stepForCount(count, max);
	return {
		color: step === ZERO_STEP ? SURFACE[mode] : DENSITY_RAMP[mode][step],
		opacity: FILL_OPACITY,
		dashed: false
	};
}

/** Legenda do coroplético — lê as mesmas constantes que a camada (AC-5). */
export function choroplethLegend(mode: Mode = 'light') {
	const labels = ['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'];
	return [
		{ ...choroplethStyle(null, 1, mode), label: 'Sem dado' },
		{ ...choroplethStyle(0, 1, mode), label: 'Nenhuma ocorrência' },
		...DENSITY_RAMP[mode].map((color, i) => ({
			color,
			opacity: FILL_OPACITY,
			dashed: false,
			label: labels[i]
		}))
	];
}

/**
 * Expressão de `fill-color` do MapLibre, derivada da mesma rampa da legenda.
 * Devolvida como array cru para manter o módulo livre de MapLibre; quem pinta
 * faz o cast.
 */
export function choroplethFillColor(mode: Mode = 'light'): unknown[] {
	const ramp = DENSITY_RAMP[mode];
	return [
		'match',
		['get', STEP_PROPERTY],
		ZERO_STEP,
		SURFACE[mode],
		...ramp.flatMap((color, i) => [i, color]),
		SURFACE[mode]
	];
}

/** `fill-opacity`: quem não tem degrau não tem preenchimento (AC-7). */
export function choroplethFillOpacity(): unknown[] {
	return ['case', ['has', STEP_PROPERTY], FILL_OPACITY, NO_DATA_OPACITY];
}

// --- Aplicação sobre o GeoJSON -------------------------------------------

interface GeoJsonFeatureLike {
	type: string;
	properties: Record<string, unknown> | null;
	geometry: unknown;
}

export interface GeoJsonLike {
	type: string;
	features: GeoJsonFeatureLike[];
}

/** Lê o nome do bairro de um feature, tentando as chaves conhecidas. */
export function featureName(
	properties: Record<string, unknown> | null,
	nameKey?: string
): string | null {
	if (!properties) return null;
	const keys = nameKey ? [nameKey, ...NAME_KEYS] : NAME_KEYS;
	for (const key of keys) {
		const value = properties[key];
		if (typeof value === 'string' && value.trim() !== '') return value.trim();
	}
	return null;
}

/**
 * Devolve uma cópia do GeoJSON com `cz_step` / `cz_count` injetados, junto das
 * estatísticas da junção. Polígono sem dado fica **sem** as propriedades — é
 * essa ausência que a expressão de opacidade lê para não pintar (AC-7).
 */
export function applyChoroplethCounts(
	geojson: GeoJsonLike,
	rows: readonly NeighborhoodCount[],
	options?: { nameKey?: string }
): { data: GeoJsonLike; join: ChoroplethJoin } {
	const names = geojson.features
		.map((feature) => featureName(feature.properties, options?.nameKey))
		.filter((name): name is string => name !== null);

	const join = joinNeighborhoodCounts(names, rows);

	const features = geojson.features.map((feature) => {
		const name = featureName(feature.properties, options?.nameKey);
		const count = name === null ? null : (join.counts.get(name) ?? null);
		const properties: Record<string, unknown> = { ...(feature.properties ?? {}) };
		delete properties[STEP_PROPERTY];
		delete properties[COUNT_PROPERTY];
		if (count !== null) {
			properties[COUNT_PROPERTY] = count;
			properties[STEP_PROPERTY] = stepForCount(count, join.max);
		}
		return { ...feature, properties };
	});

	return { data: { ...geojson, features }, join };
}
