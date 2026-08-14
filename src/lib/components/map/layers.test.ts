import { describe, expect, it } from 'vitest';
import { DENSITY_RAMP, SEVERITY, THERMAL } from '$lib/viz/colors';
import {
	CLUSTER_BREAKS,
	LAYERS_BY_MODE,
	clusterColors,
	clusterIcon,
	clusterLegend,
	clusterRadius,
	densityLegendRows,
	heatmapColor,
	heatmapWeight,
	mapLayers,
	severityColor,
	severityLegend,
	severityRadius,
	themePaint,
	toHeatGeoJSON,
	toPointsGeoJSON
} from './layers';
import type { Incident } from '$lib/data/ui-types';

const incident = (over: Partial<Incident> = {}): Incident => ({
	id: 'a',
	date: '2026-07-01',
	time: '12:00',
	region: 'Rio de Janeiro',
	neighborhood: 'Copacabana',
	address: 'Rua Tonelero, Copacabana',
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
		// A camada agora escolhe um HEXÁGONO por faixa (ADR-014); as quebras
		// continuam sendo as mesmas, e a expressão tem que carregá-las.
		const icon = clusterIcon();
		expect(icon[3]).toBe(5);
		expect(icon[5]).toBe(10);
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

	it('AC-5: legenda e ícones de agrupamento saem das mesmas cores', () => {
		const colors = clusterColors('light');
		expect(clusterLegend('light').map((row) => row.color)).toEqual([...colors]);
		for (const color of colors) expect(DENSITY_RAMP.light).toContain(color);
	});

	it('AC-5: a correspondência se mantém no tema escuro', () => {
		const colors = clusterColors('dark');
		expect(clusterLegend('dark').map((row) => row.color)).toEqual([...colors]);
		for (const color of colors) expect(DENSITY_RAMP.dark).toContain(color);
	});
});

describe('gravidade', () => {
	// Estes dois testes afirmavam que gravidade era pintada com degraus do
	// `DENSITY_RAMP` — o design anterior, em que os tres estados eram tons do
	// mesmo laranja e ficavam indistinguiveis num ponto de 4-8 px. Gravidade
	// virou paleta propria de tres matizes (`SEVERITY`). O AC-5 nao mudou: o que
	// ele exige e que legenda e camada nao divirjam, e e isso que se afirma aqui.
	it('AC-5: legenda e camada de ponto usam os mesmos hex de SEVERITY', () => {
		const color = severityColor('light');
		const rows = severityLegend('light');
		expect(rows).toHaveLength(3);
		for (const row of rows) {
			expect(color).toContain(row.color);
			expect(Object.values(SEVERITY.light)).toContain(row.color);
		}
	});

	it('AC-5: os tres estados de gravidade sao matizes distintas', () => {
		const rows = severityLegend('light');
		expect(new Set(rows.map((r) => r.color)).size).toBe(3);
		// E nenhuma pode ser degrau da rampa sequencial, senao a distincao entre
		// "estado" e "magnitude" volta a se perder.
		for (const row of rows) {
			expect(DENSITY_RAMP.light).not.toContain(row.color);
		}
	});

	it('AC-5: a ordem de gravidade tambem esta no tamanho, nao so na cor', () => {
		const radius = JSON.stringify(severityRadius());
		expect(radius).toContain('fatalities');
		expect(radius).toContain('injuries');
	});
});

describe('densidade', () => {
	// ~~AC-1 (peso le a contagem da celula)~~ superseded by AC-16: o campo agora
	// vem de ocorrencias, e cada uma pesa 1 — quem acumula e o kernel da camada.
	it('AC-16: cada ocorrencia pesa 1 no campo — quem acumula e o kernel', () => {
		// A formula do React (count 0->0, 20->1) faz cada ponto pesar 0.05 e o
		// campo some no recorte padrao. Ver a nota em layers.ts.
		expect(heatmapWeight()).toBe(1);
	});

	it('AC-5: legenda e rampa do heatmap usam os mesmos hex', () => {
		const color = heatmapColor('light');
		for (const row of densityLegendRows('light')) {
			expect(color).toContain(row.color);
		}
		// A rampa do heatmap e TERMICA (ciano -> ambar -> vermelho), nao a
		// sequencial de matiz unica: campo continuo se le pela progressao de
		// temperatura, nao por degraus de luminancia. Ver a nota em colors.ts.
		expect(densityLegendRows('light').map((r) => r.color)).toEqual([...THERMAL.light]);
	});

	// ~~AC-1 (celulas da API alimentam o heatmap)~~ superseded by AC-16.
	// A camada `heatmap` faz a propria estimativa de densidade pelo raio do
	// kernel; a grade agregada binava o dado duas vezes e desenhava um
	// reticulado regular. Ver docs/specs/02-map/spec.md.
	it('AC-16: o campo de calor e alimentado por ocorrencias, nao por celulas', () => {
		const fc = toHeatGeoJSON([incident(), incident({ id: 'b', longitude: -43.2 })]);
		expect(fc.features).toHaveLength(2);
		expect(fc.features[0].geometry.coordinates).toEqual([-43.18, -22.97]);
	});

	it('AC-16: ocorrencia sem coordenada nao entra no campo de calor', () => {
		expect(toHeatGeoJSON([incident({ longitude: Number.NaN })]).features).toHaveLength(0);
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

	it('AC-4: todo modo so acende camada que existe, e toda camada e usada', () => {
		const assigned = Object.values(LAYERS_BY_MODE).flat();
		const declared = mapLayers('light').map((l) => l.id);
		// Conjuntos, nao listas: a anotacao editorial pertence a DOIS modos de
		// proposito (pontos e densidade). O teste antes exigia "exatamente um
		// modo", o que era premissa do desenho antigo, nao um requisito — o que
		// importa e nao acender camada inexistente nem deixar camada orfa.
		expect(new Set(assigned)).toEqual(new Set(declared));
		for (const id of assigned) expect(declared).toContain(id);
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
