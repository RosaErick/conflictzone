/**
 * Coroplético — junção por nome e pintura.
 *
 * ⚠️ Os polígonos reais (data.rio / IPP) **não estão no repo**: a licença não
 * foi verificada e o asset ficou de fora deliberadamente (ver o relatório da
 * spec 02-map). Estes testes usam um fixture de mão com a mesma forma do dado
 * real — `properties.nome`, que é o campo de nome do layer "Limite de Bairros".
 * A junção é a parte frágil e é ela que está sob teste; o peso do arquivo não é.
 */
import { describe, expect, it } from 'vitest';
import { DENSITY_RAMP, SURFACE } from '$lib/viz/colors';
import {
	COUNT_PROPERTY,
	FILL_OPACITY,
	NO_DATA_OPACITY,
	STEP_PROPERTY,
	ZERO_STEP,
	applyChoroplethCounts,
	choroplethFillColor,
	choroplethFillOpacity,
	choroplethLegend,
	choroplethStyle,
	joinNeighborhoodCounts,
	normalizeNeighborhoodName,
	stepForCount,
	type GeoJsonLike
} from './choropleth';

/** Fixture: quatro bairros, um deles com o nome "difícil" de propósito. */
const FIXTURE: GeoJsonLike = {
	type: 'FeatureCollection',
	features: [
		{ type: 'Feature', properties: { nome: 'Copacabana' }, geometry: null },
		{ type: 'Feature', properties: { nome: 'Complexo do Alemão' }, geometry: null },
		{ type: 'Feature', properties: { nome: 'Vila Isabel' }, geometry: null },
		{ type: 'Feature', properties: { nome: 'Grumari' }, geometry: null }
	]
};

const names = (fc: GeoJsonLike) => fc.features.map((f) => String(f.properties?.nome));

describe('normalizeNeighborhoodName', () => {
	it('AC-6: acento, caixa e pontuação não separam o mesmo bairro', () => {
		expect(normalizeNeighborhoodName('Complexo do Alemão')).toBe(
			normalizeNeighborhoodName('  COMPLEXO DO ALEMAO  ')
		);
		expect(normalizeNeighborhoodName("Santa Teresa")).toBe('santa teresa');
	});

	it('AC-6: normalização não colapsa bairros diferentes', () => {
		expect(normalizeNeighborhoodName('Vila Isabel')).not.toBe(
			normalizeNeighborhoodName('Vila Kosmos')
		);
		expect(normalizeNeighborhoodName('Jardim Botânico')).not.toBe(
			normalizeNeighborhoodName('Jardim Guanabara')
		);
	});
});

describe('joinNeighborhoodCounts', () => {
	it('AC-6: casa por nome apesar de acento e caixa', () => {
		const join = joinNeighborhoodCounts(names(FIXTURE), [
			{ neighborhood: 'COPACABANA', incidents: 12 }
		]);
		expect(join.counts.get('Copacabana')).toBe(12);
	});

	it('AC-6: casa "Complexo do Alemão" com "Alemão"', () => {
		const join = joinNeighborhoodCounts(names(FIXTURE), [
			{ neighborhood: 'Alemão', incidents: 30 }
		]);
		expect(join.counts.get('Complexo do Alemão')).toBe(30);
		expect(join.unmatchedRows).toEqual([]);
	});

	it('AC-7: polígono ausente do breakdown vira null, nunca 0', () => {
		const join = joinNeighborhoodCounts(names(FIXTURE), [
			{ neighborhood: 'Copacabana', incidents: 12 }
		]);
		expect(join.counts.get('Grumari')).toBeNull();
		expect(join.counts.get('Grumari')).not.toBe(0);
	});

	it('AC-7: contagem 0 explícita continua sendo 0, e não "sem dado"', () => {
		const join = joinNeighborhoodCounts(names(FIXTURE), [
			{ neighborhood: 'Copacabana', incidents: 9 },
			{ neighborhood: 'Grumari', incidents: 0 }
		]);
		expect(join.counts.get('Grumari')).toBe(0);
	});

	it('AC-6: a falha de junção é reportada dos dois lados', () => {
		const join = joinNeighborhoodCounts(names(FIXTURE), [
			{ neighborhood: 'Copacabana', incidents: 12 },
			{ neighborhood: 'Bairro Que Não Existe', incidents: 4 }
		]);
		expect(join.unmatchedPolygons).toEqual(['Complexo do Alemão', 'Vila Isabel', 'Grumari']);
		expect(join.unmatchedRows).toEqual(['Bairro Que Não Existe']);
	});

	it('AC-6: o max da escala vem só das contagens casadas', () => {
		const join = joinNeighborhoodCounts(names(FIXTURE), [
			{ neighborhood: 'Copacabana', incidents: 12 },
			{ neighborhood: 'Bairro Que Não Existe', incidents: 900 }
		]);
		expect(join.max).toBe(12);
	});

	it('AC-6: breakdown vazio deixa toda a cidade sem dado, não zerada', () => {
		const join = joinNeighborhoodCounts(names(FIXTURE), []);
		expect([...join.counts.values()].every((count) => count === null)).toBe(true);
		expect(join.unmatchedPolygons).toHaveLength(4);
	});
});

describe('stepForCount', () => {
	it('AC-6: cada contagem cai num degrau da rampa sequencial', () => {
		const max = 100;
		expect(stepForCount(1, max)).toBe(0);
		expect(stepForCount(100, max)).toBe(DENSITY_RAMP.light.length - 1);
		expect(stepForCount(60, max)).toBeGreaterThan(stepForCount(20, max));
	});

	it('AC-6: o degrau nunca sai da rampa', () => {
		for (const count of [1, 7, 42, 99, 100, 5000]) {
			const step = stepForCount(count, 100);
			expect(step).toBeGreaterThanOrEqual(0);
			expect(step).toBeLessThan(DENSITY_RAMP.light.length);
		}
	});

	it('AC-7: contagem 0 tem um degrau próprio, fora da rampa', () => {
		expect(stepForCount(0, 100)).toBe(ZERO_STEP);
	});
});

describe('choroplethStyle', () => {
	it('AC-7: sem dado, zero e o degrau mais claro são três desenhos distintos', () => {
		const noData = choroplethStyle(null, 100);
		const zero = choroplethStyle(0, 100);
		const lightest = choroplethStyle(1, 100);

		// Distintos entre si…
		expect(noData).not.toEqual(zero);
		expect(zero).not.toEqual(lightest);
		expect(noData).not.toEqual(lightest);

		// …e a distinção de "sem dado" não é só cor: não é preenchido, e o
		// contorno é tracejado.
		expect(noData.opacity).toBe(NO_DATA_OPACITY);
		expect(noData.dashed).toBe(true);
		expect(zero.opacity).toBe(FILL_OPACITY);
		expect(zero.dashed).toBe(false);
		expect(zero.color).toBe(SURFACE.light);
		expect(lightest.color).toBe(DENSITY_RAMP.light[0]);
	});

	it('AC-7: a distinção sobrevive no tema escuro', () => {
		const noData = choroplethStyle(null, 100, 'dark');
		const zero = choroplethStyle(0, 100, 'dark');
		const lightest = choroplethStyle(1, 100, 'dark');
		expect(noData.opacity).not.toBe(zero.opacity);
		expect(zero.color).toBe(SURFACE.dark);
		expect(lightest.color).toBe(DENSITY_RAMP.dark[0]);
	});
});

describe('legenda e camada', () => {
	it('AC-5: a legenda usa exatamente as cores da rampa de lib/viz/colors', () => {
		const legend = choroplethLegend('light');
		expect(legend.map((row) => row.color).slice(2)).toEqual([...DENSITY_RAMP.light]);
		expect(legend[0].label).toBe('Sem dado');
	});

	it('AC-5: a expressão de fill-color carrega os mesmos hex da legenda', () => {
		const expression = choroplethFillColor('light');
		for (const color of DENSITY_RAMP.light) {
			expect(expression).toContain(color);
		}
		expect(expression).toContain(SURFACE.light);
	});

	it('AC-7: a expressão de opacidade só pinta quem tem degrau', () => {
		expect(choroplethFillOpacity()).toEqual([
			'case',
			['has', STEP_PROPERTY],
			FILL_OPACITY,
			NO_DATA_OPACITY
		]);
	});
});

describe('applyChoroplethCounts', () => {
	it('AC-6: injeta degrau e contagem em quem casou', () => {
		const { data } = applyChoroplethCounts(FIXTURE, [
			{ neighborhood: 'Copacabana', incidents: 100 },
			{ neighborhood: 'Vila Isabel', incidents: 20 }
		]);
		const copacabana = data.features[0].properties!;
		expect(copacabana[COUNT_PROPERTY]).toBe(100);
		expect(copacabana[STEP_PROPERTY]).toBe(DENSITY_RAMP.light.length - 1);
		expect(data.features[2].properties![STEP_PROPERTY]).toBe(stepForCount(20, 100));
	});

	it('AC-7: quem não casou fica SEM a propriedade de degrau', () => {
		const { data, join } = applyChoroplethCounts(FIXTURE, [
			{ neighborhood: 'Copacabana', incidents: 100 }
		]);
		const grumari = data.features[3].properties!;
		expect(STEP_PROPERTY in grumari).toBe(false);
		expect(COUNT_PROPERTY in grumari).toBe(false);
		expect(join.unmatchedPolygons).toContain('Grumari');
	});

	it('AC-7: quem casou com 0 fica com o degrau de zero, não sem propriedade', () => {
		const { data } = applyChoroplethCounts(FIXTURE, [
			{ neighborhood: 'Copacabana', incidents: 100 },
			{ neighborhood: 'Grumari', incidents: 0 }
		]);
		expect(data.features[3].properties![STEP_PROPERTY]).toBe(ZERO_STEP);
		expect(data.features[3].properties![COUNT_PROPERTY]).toBe(0);
	});

	it('AC-6: não muta o GeoJSON de entrada', () => {
		applyChoroplethCounts(FIXTURE, [{ neighborhood: 'Copacabana', incidents: 100 }]);
		expect(STEP_PROPERTY in FIXTURE.features[0].properties!).toBe(false);
	});

	it('AC-6: aceita outro campo de nome sem perder a junção', () => {
		const alt: GeoJsonLike = {
			type: 'FeatureCollection',
			features: [{ type: 'Feature', properties: { NOME: 'Copacabana' }, geometry: null }]
		};
		const { join } = applyChoroplethCounts(alt, [{ neighborhood: 'Copacabana', incidents: 3 }]);
		expect(join.unmatchedPolygons).toEqual([]);
	});
});
