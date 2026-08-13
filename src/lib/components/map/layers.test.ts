import { describe, expect, it } from 'vitest';
import { DENSITY_RAMP } from '$lib/viz/colors';
import {
	CLUSTER_BREAKS,
	LAYERS_BY_MODE,
	clusterColor,
	clusterLegend,
	clusterRadius,
	densityLegendRows,
	heatmapColor,
	heatmapWeight,
	mapLayers,
	severityColor,
	severityLegend,
	themePaint,
	toDensityGeoJSON,
	toPointsGeoJSON
} from './layers';
import type { Incident } from '$lib/data/ui-types';

const incident = (over: Partial<Incident> = {}): Incident => ({
	id: 'a',
	date: '2026-07-01',
	time: '12:00',
	region: 'Rio de Janeiro',
	neighborhood: 'Copacabana',
	type: 'Disparo de arma de fogo',
	fatalities: 0,
	injuries: 0,
	policePresent: false,
	latitude: -22.97,
	longitude: -43.18,
	...over
});

describe('agrupamentos', () => {
	it('AC-4: a camada usa as quebras herdadas de 5 e 10', () => {
		expect(CLUSTER_BREAKS).toEqual([5, 10]);
		const color = clusterColor('light');
		expect(color[3]).toBe(5);
		expect(color[5]).toBe(10);
		const radius = clusterRadius();
		expect(radius[3]).toBe(5);
		expect(radius[5]).toBe(10);
	});

	it('AC-4: a legenda mostra exatamente esses valores', () => {
		expect(clusterLegend('light').map((row) => row.label)).toEqual([
			'Menos de 5',
			'5 a 9',
			'10 ou mais'
		]);
	});

	it('AC-5: legenda e camada de agrupamento usam os mesmos hex', () => {
		const color = clusterColor('light');
		for (const row of clusterLegend('light')) {
			expect(color).toContain(row.color);
			expect(DENSITY_RAMP.light).toContain(row.color);
		}
	});

	it('AC-5: a correspondência se mantém no tema escuro', () => {
		const color = clusterColor('dark');
		for (const row of clusterLegend('dark')) {
			expect(color).toContain(row.color);
			expect(DENSITY_RAMP.dark).toContain(row.color);
		}
	});
});

describe('gravidade', () => {
	it('AC-5: legenda e camada de ponto usam os mesmos hex da rampa', () => {
		const color = severityColor('light');
		for (const row of severityLegend('light')) {
			expect(color).toContain(row.color);
			expect(DENSITY_RAMP.light).toContain(row.color);
		}
	});

	it('AC-5: mais grave é mais escuro na rampa', () => {
		const rows = severityLegend('light');
		const index = (hex: string) => DENSITY_RAMP.light.indexOf(hex as never);
		expect(index(rows[0].color)).toBeGreaterThan(index(rows[1].color));
		expect(index(rows[1].color)).toBeGreaterThan(index(rows[2].color));
	});
});

describe('densidade', () => {
	it('AC-1: o peso da célula lê a contagem que veio da API', () => {
		expect(JSON.stringify(heatmapWeight())).toContain('"count"');
	});

	it('AC-5: legenda e rampa do heatmap usam os mesmos hex', () => {
		const color = heatmapColor('light');
		for (const row of densityLegendRows('light')) {
			expect(color).toContain(row.color);
		}
		expect(densityLegendRows('light').map((r) => r.color)).toEqual([...DENSITY_RAMP.light]);
	});

	it('AC-1: as células da API viram a fonte do heatmap sem reinterpretação', () => {
		const cells = [
			{
				type: 'Feature' as const,
				geometry: { type: 'Point' as const, coordinates: [-43.2, -22.9] as [number, number] },
				properties: { count: 7 }
			}
		];
		expect(toDensityGeoJSON(cells).features[0].properties.count).toBe(7);
		expect(toDensityGeoJSON(undefined).features).toEqual([]);
	});
});

describe('pontos', () => {
	it('AC-4: as propriedades que a camada pinta chegam no GeoJSON', () => {
		const fc = toPointsGeoJSON([incident({ fatalities: 2, injuries: 1 })]);
		expect(fc.features[0].properties.fatalities).toBe(2);
		expect(fc.features[0].properties.injuries).toBe(1);
		expect(fc.features[0].geometry.coordinates).toEqual([-43.18, -22.97]);
	});

	it('AC-4: ocorrência sem coordenada não entra no mapa', () => {
		const fc = toPointsGeoJSON([incident({ latitude: NaN }), incident({ id: 'b' })]);
		expect(fc.features).toHaveLength(1);
		expect(fc.features[0].properties.id).toBe('b');
	});
});

describe('camadas', () => {
	it('AC-4: todo modo acende camadas que existem de verdade', () => {
		const ids = new Set(mapLayers('light').map((layer) => layer.id));
		for (const layers of Object.values(LAYERS_BY_MODE)) {
			expect(layers.length).toBeGreaterThan(0);
			for (const id of layers) expect(ids.has(id)).toBe(true);
		}
	});

	it('AC-4: cada camada pertence a exatamente um modo', () => {
		const assigned = Object.values(LAYERS_BY_MODE).flat();
		expect(new Set(assigned).size).toBe(assigned.length);
		expect(assigned.sort()).toEqual(mapLayers('light').map((l) => l.id).sort());
	});

	it('AC-4: toda camada nasce invisível — quem acende é o modo', () => {
		for (const layer of mapLayers('light')) {
			expect(layer.layout?.visibility).toBe('none');
		}
	});

	it('AC-5: a repintura por tema cobre toda propriedade de cor das camadas', () => {
		const painted = new Set(themePaint('dark').map(([layer]) => layer));
		for (const layer of mapLayers('dark')) {
			if (Object.keys(layer.paint ?? {}).length > 0) expect(painted.has(layer.id)).toBe(true);
		}
		// E os valores repintados são os do tema pedido, não os do claro.
		const values = JSON.stringify(themePaint('dark'));
		expect(values).toContain(DENSITY_RAMP.dark[4]);
		expect(values).not.toContain(DENSITY_RAMP.light[4]);
	});
});
