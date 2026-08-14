import { describe, expect, it } from 'vitest';
import { clampIndex, monthSteps, nextIndex } from './timeWindow';

describe('monthSteps', () => {
	it('gera um passo por mês e prende as pontas ao recorte', () => {
		const steps = monthSteps(new Date(2026, 0, 15), new Date(2026, 2, 10));

		expect(steps.map((s) => [s.initialdate, s.finaldate])).toEqual([
			// A primeira janela começa no dia do recorte, não no dia 1º…
			['2026-01-15', '2026-01-31'],
			['2026-02-01', '2026-02-28'],
			// …e a última termina no dia do recorte, não no fim do mês.
			['2026-03-01', '2026-03-10']
		]);
	});

	it('rotula o mês em PT-BR, por extenso', () => {
		const [step] = monthSteps(new Date(2026, 7, 1), new Date(2026, 7, 31));
		expect(step.label).toBe('agosto de 2026');
	});

	it('recorte dentro de um mês só vira um passo (a timeline não se aplica)', () => {
		const steps = monthSteps(new Date(2026, 4, 3), new Date(2026, 4, 20));
		expect(steps).toEqual([
			{ initialdate: '2026-05-03', finaldate: '2026-05-20', label: 'maio de 2026' }
		]);
	});

	it('devolve [] para recorte aberto ou invertido', () => {
		expect(monthSteps(undefined, new Date(2026, 0, 1))).toEqual([]);
		expect(monthSteps(new Date(2026, 0, 1), undefined)).toEqual([]);
		expect(monthSteps(undefined, undefined)).toEqual([]);
		expect(monthSteps(new Date(2026, 5, 1), new Date(2026, 0, 1))).toEqual([]);
	});

	it('mesmo dia no início e no fim vira uma janela de um dia', () => {
		expect(monthSteps(new Date(2026, 2, 9), new Date(2026, 2, 9))).toEqual([
			{ initialdate: '2026-03-09', finaldate: '2026-03-09', label: 'março de 2026' }
		]);
	});

	it('cobre o recorte típico do app (2020 → hoje) sem bater no teto de guarda', () => {
		const steps = monthSteps(new Date(2020, 0, 1), new Date(2026, 7, 14));
		expect(steps).toHaveLength(6 * 12 + 8); // jan/2020 … ago/2026
		expect(steps[0].label).toBe('janeiro de 2020');
		expect(steps.at(-1)?.finaldate).toBe('2026-08-14');
	});

	it('para no teto de 120 meses num recorte absurdo', () => {
		expect(monthSteps(new Date(2000, 0, 1), new Date(2030, 0, 1))).toHaveLength(120);
	});
});

describe('clampIndex', () => {
	it('prende o índice ao intervalo quando o recorte encurta', () => {
		expect(clampIndex(9, 3)).toBe(2);
		expect(clampIndex(-4, 3)).toBe(0);
		expect(clampIndex(1, 3)).toBe(1);
	});

	it('devolve 0 sem passo nenhum (o chamador ainda checa o total)', () => {
		expect(clampIndex(5, 0)).toBe(0);
		expect(clampIndex(0, -1)).toBe(0);
	});

	it('ignora valor não finito vindo do range', () => {
		expect(clampIndex(Number.NaN, 5)).toBe(0);
	});
});

describe('nextIndex', () => {
	it('avança um passo enquanto houver mês pela frente', () => {
		expect(nextIndex(0, 4)).toBe(1);
		expect(nextIndex(2, 4)).toBe(3);
	});

	it('devolve null no último mês — é assim que o auto-play para sozinho', () => {
		expect(nextIndex(3, 4)).toBeNull();
		// Nunca cicla: o fim não volta para o começo.
		expect(nextIndex(3, 4)).not.toBe(0);
	});

	it('devolve null sem passo nenhum e para índice além do fim', () => {
		expect(nextIndex(0, 0)).toBeNull();
		expect(nextIndex(99, 4)).toBeNull();
	});

	it('trata um único mês como fim imediato', () => {
		expect(nextIndex(0, 1)).toBeNull();
	});
});
