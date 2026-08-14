import { describe, it, expect } from 'vitest';
import {
	buildAngles,
	MIN_DEATHS_FOR_ANGLE,
	MIN_INJURIES_FOR_ANGLE,
	MIN_POLICE_SHARE_FOR_ANGLE
} from './ledeAngles';
import type { Lede } from './lede';
import type { StatsResponse } from './api-types';

const lede = (over: Partial<Lede> = {}): Lede => ({
	magnitude: { count: 30, periodLabel: 'nos últimos 32 dias' },
	variation: { percent: 21, direction: 'abaixo' },
	concentration: null,
	empty: false,
	...over
});

const stats = (over: Partial<StatsResponse> = {}): StatsResponse => ({
	totalIncidents: 30,
	totalFatalities: 12,
	totalInjuries: 8,
	policeInvolvedCount: 19,
	policeInvolvedPercentage: 63,
	...over
});

describe('buildAngles', () => {
	it('silêncio continua silêncio: sem lede, nenhum ângulo', () => {
		// AC-7/AC-8 do lede: em dado obsoleto ou com erro não se afirma nada, e a
		// rotação não pode ser a brecha por onde uma afirmação volta.
		expect(buildAngles({ lede: null, stats: stats() })).toEqual([]);
	});

	it('o primeiro ângulo é sempre o principal', () => {
		const angles = buildAngles({ lede: lede(), stats: stats() });
		expect(angles[0].id).toBe('principal');
		expect(angles[0].tail).toEqual({ kind: 'variacao', percent: 21, direction: 'abaixo' });
	});

	it('todo ângulo repete a mesma magnitude — só o complemento muda', () => {
		const angles = buildAngles({ lede: lede(), stats: stats() });
		for (const angle of angles) {
			expect(angle.magnitude).toEqual({ count: 30, periodLabel: 'nos últimos 32 dias' });
		}
	});

	it('mortes viram ângulo quando há massa', () => {
		const angles = buildAngles({ lede: lede(), stats: stats({ totalFatalities: 12 }) });
		expect(angles.find((a) => a.id === 'mortes')?.tail).toEqual({ kind: 'mortes', count: 12 });
	});

	it('mortes abaixo do piso NÃO viram ângulo', () => {
		// Uma morte é um fato; como manchete rotativa vira dramatização.
		const angles = buildAngles({
			lede: lede(),
			stats: stats({ totalFatalities: MIN_DEATHS_FOR_ANGLE - 1 })
		});
		expect(angles.some((a) => a.id === 'mortes')).toBe(false);
	});

	it('feridos abaixo do piso NÃO viram ângulo', () => {
		const angles = buildAngles({
			lede: lede(),
			stats: stats({ totalInjuries: MIN_INJURIES_FOR_ANGLE - 1 })
		});
		expect(angles.some((a) => a.id === 'feridos')).toBe(false);
	});

	it('presença policial só vira ângulo quando é notável', () => {
		const baixo = buildAngles({
			lede: lede(),
			stats: stats({ policeInvolvedPercentage: MIN_POLICE_SHARE_FOR_ANGLE - 1 })
		});
		expect(baixo.some((a) => a.id === 'policia')).toBe(false);

		const alto = buildAngles({
			lede: lede(),
			stats: stats({ policeInvolvedPercentage: MIN_POLICE_SHARE_FOR_ANGLE })
		});
		expect(alto.some((a) => a.id === 'policia')).toBe(true);
	});

	it('concentração entra como ângulo quando o lede a afirmou', () => {
		const angles = buildAngles({
			lede: lede({ concentration: { neighborhood: 'ANDARAI', share: 0.13 } }),
			stats: stats()
		});
		expect(angles.find((a) => a.id === 'concentracao')?.tail).toEqual({
			kind: 'concentracao',
			neighborhood: 'ANDARAI',
			share: 0.13
		});
	});

	it('recorte pobre não rotaciona: sobra um ângulo só', () => {
		const angles = buildAngles({
			lede: lede(),
			stats: stats({ totalFatalities: 1, totalInjuries: 0, policeInvolvedPercentage: 5 })
		});
		expect(angles).toHaveLength(1);
		expect(angles[0].id).toBe('principal');
	});

	it('recorte vazio não desdobra em ângulos', () => {
		const angles = buildAngles({
			lede: lede({ empty: true, variation: null }),
			stats: stats({ totalIncidents: 0, totalFatalities: 0, totalInjuries: 0 })
		});
		expect(angles).toEqual([]);
	});

	it('ids são únicos — a rotação usa isso como chave', () => {
		const angles = buildAngles({
			lede: lede({ concentration: { neighborhood: 'MARE', share: 0.09 } }),
			stats: stats()
		});
		expect(new Set(angles.map((a) => a.id)).size).toBe(angles.length);
	});
});
