import { describe, it, expect } from 'vitest';
import { compareGrids, summarize, bucketFor } from './comparison';
import type { DensityFeature } from './api-types';

const cell = (lng: number, lat: number, count: number) =>
	({
		type: 'Feature',
		properties: { count },
		geometry: { type: 'Point', coordinates: [lng, lat] }
	}) as unknown as DensityFeature;

describe('compareGrids', () => {
	it('casa células pelo centro e calcula a diferença', () => {
		const rows = compareGrids([cell(-43.2, -22.9, 3)], [cell(-43.2, -22.9, 8)]);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ before: 3, after: 8, delta: 5 });
	});

	it('célula só no depois conta como zero no antes', () => {
		// Apareceu ocorrência onde não havia — isso é informação, não ausência.
		const rows = compareGrids([], [cell(-43.2, -22.9, 4)]);
		expect(rows[0]).toMatchObject({ before: 0, after: 4, delta: 4 });
	});

	it('célula só no antes conta como zero no depois', () => {
		const rows = compareGrids([cell(-43.2, -22.9, 6)], []);
		expect(rows[0]).toMatchObject({ before: 6, after: 0, delta: -6 });
	});

	it('grades vazias não quebram', () => {
		expect(compareGrids(undefined, undefined)).toEqual([]);
		expect(compareGrids([], [])).toEqual([]);
	});

	it('célula sem coordenada válida é descartada', () => {
		const ruim = {
			type: 'Feature',
			properties: { count: 5 },
			geometry: { type: 'Point', coordinates: [Number.NaN, -22.9] }
		} as unknown as DensityFeature;
		expect(compareGrids([ruim], [])).toEqual([]);
	});

	it('count ausente vira zero em vez de NaN', () => {
		const semCount = {
			type: 'Feature',
			properties: {},
			geometry: { type: 'Point', coordinates: [-43.2, -22.9] }
		} as unknown as DensityFeature;
		const rows = compareGrids([semCount], [cell(-43.2, -22.9, 3)]);
		expect(rows[0].before).toBe(0);
		expect(rows[0].delta).toBe(3);
	});
});

describe('bucketFor', () => {
	it('movimento dentro da faixa estável não vira cor forte', () => {
		// 1 → 2 ocorrências é ruído com aparência de tendência. Mesma lógica dos
		// pisos do lede, aplicada ao mapa.
		expect(bucketFor(1, 10)).toBe(0);
		expect(bucketFor(-1, 10)).toBe(0);
		expect(bucketFor(0, 10)).toBe(0);
	});

	it('separa subida fraca de subida forte pela metade da escala', () => {
		expect(bucketFor(3, 10)).toBe(1);
		expect(bucketFor(8, 10)).toBe(2);
	});

	it('a descida é simétrica à subida', () => {
		expect(bucketFor(-3, 10)).toBe(-1);
		expect(bucketFor(-8, 10)).toBe(-2);
	});
});

describe('summarize', () => {
	it('soma os dois períodos e a variação percentual', () => {
		const rows = compareGrids(
			[cell(-43.2, -22.9, 10), cell(-43.3, -22.9, 5)],
			[cell(-43.2, -22.9, 20), cell(-43.3, -22.9, 5)]
		);
		const s = summarize(rows);
		expect(s.before).toBe(15);
		expect(s.after).toBe(25);
		expect(s.delta).toBe(10);
		expect(s.percent).toBe(67);
	});

	it('antes zerado não vira variação percentual', () => {
		// Divisão por zero não vira afirmação — mesma regra do lede (AC-10).
		const rows = compareGrids([], [cell(-43.2, -22.9, 9)]);
		expect(summarize(rows).percent).toBeNull();
	});

	it('conta células que pioraram, melhoraram e ficaram estáveis', () => {
		const rows = compareGrids(
			[cell(-43.1, -22.9, 1), cell(-43.2, -22.9, 10), cell(-43.3, -22.9, 4)],
			[cell(-43.1, -22.9, 1), cell(-43.2, -22.9, 0), cell(-43.3, -22.9, 14)]
		);
		const s = summarize(rows);
		expect(s.stable).toBe(1);
		expect(s.better).toBe(1);
		expect(s.worse).toBe(1);
	});
});
