/**
 * Critérios de `docs/specs/01-lede/spec.md`. O id do critério abre o nome do
 * teste — greppável nos dois sentidos.
 *
 * AC-11 (o lede acompanha o recorte) é integração: depende da query e da
 * rota, não de `buildLede`. Registrado como não-testado em tasks.md.
 */
import { describe, it, expect } from 'vitest';
import {
	buildLede,
	periodLabel,
	MIN_INCIDENTS_FOR_TREND,
	MIN_TOP_COUNT,
	MIN_TOP_SHARE,
	type LedeInput
} from './lede';
import type {
	NeighborhoodDataItem,
	StatsQueryParams,
	StatsResponse
} from '$lib/data/api-types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/** "Hoje" fixo: o rótulo do período não pode depender do relógio do CI. */
const NOW = new Date(2026, 7, 13); // 13/08/2026

/** Janela de 30 dias terminando hoje. */
const RANGE_30D: StatsQueryParams = {
	initialdate: '2026-07-15',
	finaldate: '2026-08-13',
	city: 'Rio de Janeiro'
};

function stats(totalIncidents: number): StatsResponse {
	return {
		totalIncidents,
		totalFatalities: 0,
		totalInjuries: 0,
		policeInvolvedCount: 0,
		policeInvolvedPercentage: 0
	};
}

function neighborhood(name: string, incidents: number): NeighborhoodDataItem {
	return { neighborhood: name, incidents, fatalities: 0 };
}

/** Caminho feliz por padrão; cada teste sobrescreve só o que o critério exige. */
function input(overrides: Partial<LedeInput> = {}): LedeInput {
	return {
		state: 'ready',
		params: RANGE_30D,
		stats: stats(412),
		previousStats: stats(381),
		byNeighborhood: [],
		now: NOW,
		...overrides
	};
}

// ---------------------------------------------------------------------------
// Critérios
// ---------------------------------------------------------------------------

describe('buildLede', () => {
	it('AC-1: afirma magnitude no caminho feliz', () => {
		const lede = buildLede(input());

		expect(lede).not.toBeNull();
		expect(lede?.magnitude.count).toBe(412);
		expect(lede?.magnitude.periodLabel).toBe('nos últimos 30 dias');
		expect(lede?.empty).toBe(false);
	});

	it('AC-2: afirma direção contra o período anterior', () => {
		// 381 → 412 = +8,1%, arredondado ao inteiro.
		const lede = buildLede(input({ stats: stats(412), previousStats: stats(381) }));

		expect(lede?.variation).toEqual({ percent: 8, direction: 'acima' });
	});

	it('AC-2: afirma direção "abaixo" quando o período cai', () => {
		// 412 → 381 = -7,5%, arredondado a 8.
		const lede = buildLede(input({ stats: stats(381), previousStats: stats(412) }));

		expect(lede?.variation).toEqual({ percent: 8, direction: 'abaixo' });
	});

	it('AC-3: cala a variação abaixo do piso de volume', () => {
		const lede = buildLede(input({ stats: stats(9), previousStats: stats(8) }));

		// A magnitude continua de pé; só a cláusula de variação se cala.
		expect(lede?.magnitude.count).toBe(9);
		expect(lede?.variation).toBeNull();
	});

	it('AC-4: cala a variação sem período anterior comparável', () => {
		const openEnded: StatsQueryParams = { initialdate: '2026-07-15' }; // sem fim
		const lede = buildLede(input({ params: openEnded, stats: stats(412) }));

		expect(lede?.magnitude.count).toBe(412);
		expect(lede?.variation).toBeNull();
	});

	it('AC-5: afirma concentração quando o topo se destaca', () => {
		const lede = buildLede(
			input({
				stats: stats(412),
				byNeighborhood: [
					neighborhood('Bangu', 18),
					neighborhood('Complexo do Alemão', 25),
					neighborhood('Penha', 12)
				]
			})
		);

		expect(lede?.concentration?.neighborhood).toBe('Complexo do Alemão');
		expect(lede?.concentration?.share).toBeCloseTo(25 / 412, 6);
		expect(lede!.concentration!.share).toBeGreaterThanOrEqual(MIN_TOP_SHARE);
	});

	it('AC-6: cala a concentração quando o topo não se destaca', () => {
		// 12 de 400 = 3% — passa o piso de contagem, reprova no de participação.
		const lede = buildLede(
			input({
				stats: stats(400),
				byNeighborhood: [neighborhood('Penha', 12), neighborhood('Bangu', 9)]
			})
		);

		expect(lede?.magnitude.count).toBe(400);
		expect(lede?.concentration).toBeNull();
	});

	it('AC-7: silêncio total em dado obsoleto', () => {
		expect(buildLede(input({ state: 'stale' }))).toBeNull();
	});

	it('AC-8: silêncio total em erro', () => {
		expect(buildLede(input({ state: 'error' }))).toBeNull();
	});

	it('AC-9: vazio é dito, não é silêncio', () => {
		const lede = buildLede(input({ state: 'empty', stats: null, previousStats: null }));

		expect(lede).not.toBeNull();
		expect(lede?.empty).toBe(true);
		expect(lede?.magnitude.count).toBe(0);
		expect(lede?.magnitude.periodLabel).toBe('nos últimos 30 dias');
		expect(lede?.variation).toBeNull();
		expect(lede?.concentration).toBeNull();
	});

	it('AC-10: divisão por zero não vira variação', () => {
		const lede = buildLede(input({ stats: stats(40), previousStats: stats(0) }));

		expect(lede?.magnitude.count).toBe(40);
		expect(lede?.variation).toBeNull();
	});
});

// ---------------------------------------------------------------------------
// Pisos — a fronteira exata, referenciando as constantes exportadas
// ---------------------------------------------------------------------------

describe('pisos', () => {
	it('AC-3: o piso de volume é inclusivo nos dois lados', () => {
		const atFloor = buildLede(
			input({
				stats: stats(MIN_INCIDENTS_FOR_TREND),
				previousStats: stats(MIN_INCIDENTS_FOR_TREND + 6)
			})
		);
		expect(atFloor?.variation).toEqual({ percent: 17, direction: 'abaixo' });

		const belowFloor = buildLede(
			input({
				stats: stats(MIN_INCIDENTS_FOR_TREND - 1),
				previousStats: stats(MIN_INCIDENTS_FOR_TREND + 6)
			})
		);
		expect(belowFloor?.variation).toBeNull();
	});

	it('AC-2: variação que arredonda para 0% não vira direção', () => {
		// 400 → 401 = +0,25%: aritmeticamente uma alta, editorialmente nada.
		const lede = buildLede(input({ stats: stats(401), previousStats: stats(400) }));

		expect(lede?.variation).toBeNull();
	});

	it('AC-5: o piso de contagem barra fatia grande sobre total pequeno', () => {
		// 9 de 40 = 22,5% do total, mas 9 < MIN_TOP_COUNT.
		const lede = buildLede(
			input({
				stats: stats(40),
				byNeighborhood: [neighborhood('Penha', MIN_TOP_COUNT - 1)]
			})
		);

		expect(lede?.concentration).toBeNull();
	});

	it('AC-5: ignora bairro sem nome ao escolher o topo', () => {
		const lede = buildLede(
			input({
				stats: stats(200),
				byNeighborhood: [neighborhood('  ', 90), neighborhood('Bangu', 30)]
			})
		);

		expect(lede?.concentration?.neighborhood).toBe('Bangu');
	});
});

// ---------------------------------------------------------------------------
// Rótulo do período (parte de AC-1) — inclui as bordas de singular PT-BR
// ---------------------------------------------------------------------------

describe('periodLabel', () => {
	it('AC-1: diz "últimos N dias" só quando o recorte termina hoje', () => {
		expect(periodLabel(RANGE_30D, NOW)).toBe('nos últimos 30 dias');
		expect(periodLabel({ initialdate: '2026-06-01', finaldate: '2026-06-30' }, NOW)).toBe(
			'entre 1 de junho de 2026 e 30 de junho de 2026'
		);
	});

	it('AC-1: trata as bordas de um dia só e de período aberto', () => {
		expect(periodLabel({ initialdate: '2026-08-13', finaldate: '2026-08-13' }, NOW)).toBe('hoje');
		expect(periodLabel({ initialdate: '2026-05-04', finaldate: '2026-05-04' }, NOW)).toBe(
			'em 4 de maio de 2026'
		);
		expect(periodLabel({ initialdate: '2026-05-04' }, NOW)).toBe('desde 4 de maio de 2026');
		expect(periodLabel({ finaldate: '2026-05-04' }, NOW)).toBe('até 4 de maio de 2026');
		expect(periodLabel({}, NOW)).toBe('em todo o período');
	});
});
