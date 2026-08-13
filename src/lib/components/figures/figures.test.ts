/**
 * As figuras, renderizadas de verdade.
 *
 * `render` de `svelte/server` dá o HTML sem precisar de DOM nem de jsdom — é o
 * que torna testável o que não é opção de gráfico: a nota do teto do dado, a
 * legenda que chama a mesma função das células, os estados honestos, a altura
 * reservada e a alternativa não visual.
 *
 * O que **não** aparece aqui é o desenho do Observable Plot: ele é montado por
 * `{@attach}`, que só roda no cliente. A forma do gráfico é testada no seam de
 * opções, em `lib/viz/plot.test.ts`.
 */
import { describe, expect, test } from 'vitest';
import { render } from 'svelte/server';
import FigureState from './FigureState.svelte';
import HourWeekday from './HourWeekday.svelte';
import Neighborhoods from './Neighborhoods.svelte';
import Trend from './Trend.svelte';
import Types, { toggleType } from './Types.svelte';
import { DENSITY_RAMP, SURFACE } from '$lib/viz/colors';
import type { Incident } from '$lib/data/ui-types';
import type { TrendPoint } from '$lib/data/timeseries';

// `render` é tipado a partir das props do componente; nos testes passamos
// objetos literais e deixamos o TypeScript checar o que importa.
const html = (component: never, props: Record<string, unknown>): string =>
	render(component, { props: props as never }).body;

// Texto visível, sem marcação e com espaço normalizado (a quebra de linha do
// fonte não é quebra de linha na tela).
const text = (body: string) =>
	body
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

const styleColors = (body: string) =>
	[...body.matchAll(/background-color:\s*(#[0-9a-f]{6})/gi)].map((match) => match[1].toLowerCase());

const incident = (date: string, time: string): Incident => ({
	id: `${date}T${time}`,
	date,
	time,
	region: 'Rio de Janeiro',
	neighborhood: 'Penha',
	address: 'Rua Exemplo, Penha',
	type: 'Tiroteio',
	fatalities: 0,
	injuries: 0,
	policePresent: false,
	latitude: -22.9,
	longitude: -43.2
});

const points: TrendPoint[] = [
	{ key: '2026-01-01', label: '01/01', incidents: 320, fatalities: 24, injuries: 61 },
	{ key: '2026-01-02', label: '02/01', incidents: 280, fatalities: 12, injuries: 44 }
];

describe('tendência', () => {
	test('AC-3: cada painel nomeia a sua medida, sem caixa de legenda', () => {
		const body = html(Trend as never, { points, granularity: 'day', state: 'ready' });

		for (const title of ['Ocorrências', 'Mortos', 'Feridos']) {
			expect(body).toContain(`<span class="font-medium">${title}</span>`);
		}
		// A frase da figura avisa que as escalas não se comparam entre painéis.
		expect(text(body)).toContain('própria escala vertical');
	});

	test('AC-12: a tendência publica os mesmos números como tabela', () => {
		const body = html(Trend as never, { points, granularity: 'day', state: 'ready' });

		expect(body).toContain('<table');
		expect(body).toContain('Ver os números');
		for (const value of ['320', '280', '24', '61']) {
			expect(text(body)).toContain(value);
		}
	});

	test('AC-13: os números da tendência são tabulares', () => {
		const body = html(Trend as never, { points, granularity: 'day', state: 'ready' });

		// `.figure` e as células de tabela recebem `font-variant-numeric:
		// tabular-nums` em app.css — é o que impede o número de mudar de largura.
		expect(body).toMatch(/<table class="figure/);
		expect(body).toMatch(/class="figure[^"]*">600 no período/);
	});
});

describe('hora × dia', () => {
	const incidents = [
		incident('2026-01-05', '13:20'),
		incident('2026-01-05', '13:45'),
		incident('2026-01-06', '03:10')
	];

	test('AC-6: as células e a legenda usam a mesma rampa sequencial', () => {
		const body = html(HourWeekday as never, { incidents, state: 'ready', cap: 2000 });

		const ramp = DENSITY_RAMP.light.map((color) => color.toLowerCase());
		const allowed = new Set([...ramp, SURFACE.light.toLowerCase()]);
		const colors = styleColors(body);

		// 168 células + 5 amostras de legenda, e nenhuma cor fora da rampa.
		expect(colors).toHaveLength(173);
		for (const color of colors) expect(allowed).toContain(color);

		// A legenda é exata porque sai da MESMA função que pinta a célula
		// (`heatmapCellColor`), no valor representativo de cada balde.
		expect(colors.slice(-5)).toEqual(ramp);
	});

	test('AC-7: a figura declara que é amostra, não o total', () => {
		const body = text(
			html(HourWeekday as never, { incidents, state: 'ready', cap: 2000 })
		);

		expect(body).toContain('Amostra de 3 ocorrências');
		expect(body).toContain('2.000'); // o teto do fetch, dito em número
		expect(body).toContain('Não é o total do recorte');
	});

	test('AC-9: cada célula tem valor e rótulo no hover', () => {
		const body = html(HourWeekday as never, { incidents, state: 'ready', cap: 2000 });

		expect(body).toContain('title="Seg, 13h — 2 ocorrências"');
		expect(body).toContain('title="Ter, 03h — 1 ocorrência"');
		expect(body).toContain('title="Dom, 00h — 0 ocorrências"');
	});

	test('AC-12: a matriz publica os mesmos números como tabela', () => {
		const body = html(HourWeekday as never, { incidents, state: 'ready', cap: 2000 });

		expect(body).toContain('<table');
		expect(body).toContain('<caption class="sr-only">Ocorrências por dia da semana e hora do dia');
		expect(body).toMatch(/<th scope="row"[^>]*>Seg<\/th>/);
	});
});

describe('bairros', () => {
	const rows = [
		{ region: 'Complexo do Alemão', incidents: 90, fatalities: 7, color: '' },
		{ region: 'Penha', incidents: 40, fatalities: 2, color: '' }
	];

	test('AC-12: a figura de bairros publica os mesmos números como tabela', () => {
		const body = html(Neighborhoods as never, { rows, state: 'ready' });

		expect(body).toContain('<table');
		expect(text(body)).toContain('Complexo do Alemão');
		expect(text(body)).toContain('90');
		expect(text(body)).toContain('7');
	});

	test('AC-13: a tabela de bairros é tabular', () => {
		const body = html(Neighborhoods as never, { rows, state: 'ready' });
		expect(body).toMatch(/<table class="figure/);
	});

	test('a queda para a agregação client-side é dita na figura', () => {
		const body = text(
			html(Neighborhoods as never, { rows, state: 'ready', sampled: true, sampleSize: 2000 })
		);
		expect(body).toContain('amostra de 2.000 ocorrências');
	});
});

describe('tipos', () => {
	const rows = [
		{ type: 'Tiroteio', count: 12, fatalities: 3 },
		{ type: 'Disparo de arma de fogo', count: 5, fatalities: 0 }
	];

	test('AC-8: clicar num tipo alterna aquele tipo na seleção', () => {
		// O seam do clique: o componente devolve o tipo, `toggleType` decide o
		// próximo estado do filtro, e quem grava na URL é `createFilterState`.
		expect(toggleType([], 'Tiroteio')).toEqual(['Tiroteio']);
		expect(toggleType(['Homicídio'], 'Tiroteio')).toEqual(['Homicídio', 'Tiroteio']);
		expect(toggleType(['Homicídio', 'Tiroteio'], 'Tiroteio')).toEqual(['Homicídio']);

		// E a barra é um controle de verdade: alcançável por teclado, com o estado
		// de seleção exposto (não só pela cor).
		const body = html(Types as never, {
			rows,
			state: 'ready',
			selected: ['Tiroteio'],
			onToggle: () => {}
		});
		expect(body).toMatch(/<button[^>]*aria-pressed="true"[^>]*title="Tiroteio —/);
		expect(body).toMatch(/aria-pressed="false"/);
		expect(text(body)).toContain('Clique para filtrar');
	});

	test('AC-4: a cor da barra não segue o rank', () => {
		const first = styleColors(html(Types as never, { rows, state: 'ready' }));
		const withoutLeader = styleColors(html(Types as never, { rows: rows.slice(1), state: 'ready' }));

		// Mesma cor para todas as barras, e a sobrevivente mantém a sua ao perder
		// o primeiro colocado.
		expect(new Set(first).size).toBe(1);
		expect(withoutLeader).toEqual([first[1]]);
	});

	test('AC-9: cada barra de tipo tem valor e rótulo no hover', () => {
		const body = html(Types as never, { rows, state: 'ready' });
		expect(body).toContain('title="Tiroteio — 12 ocorrências"');
	});

	test('AC-12/AC-13: o ranking já é texto, com o número tabular ao lado', () => {
		const body = html(Types as never, { rows, state: 'ready' });
		expect(body).toMatch(/class="figure[^"]*">12</);
		expect(text(body)).toContain('Disparo de arma de fogo');
	});
});

describe('estados do dado', () => {
	const states = ['loading', 'error', 'stale', 'empty'] as const;

	test('AC-10: cada estado desenha a sua frase e nenhum número', () => {
		const expected = {
			loading: 'Carregando',
			error: 'Não foi possível carregar',
			stale: 'Dados desatualizados',
			empty: 'Nenhuma ocorrência no recorte'
		};

		for (const state of states) {
			const body = html(FigureState as never, { state, height: 220 });
			expect(text(body)).toContain(expected[state]);
			// Um "0" aqui seria uma afirmação falsa: erro não é zero ocorrência.
			expect(text(body)).not.toMatch(/\d/);
		}
	});

	test('AC-10: uma figura sem dado não desenha a figura', () => {
		const body = html(Neighborhoods as never, { rows: [], state: 'empty' });
		expect(body).not.toContain('<table');
		expect(text(body)).toContain('Nenhuma ocorrência no recorte');
	});

	test('AC-11: a altura é a mesma carregando e com dado', () => {
		const minHeight = (body: string) => body.match(/min-height:\s*([\d.]+)px/)?.[1];

		const loading = html(Trend as never, { points: [], granularity: 'day', state: 'loading' });
		const ready = html(Trend as never, { points, granularity: 'day', state: 'ready' });
		expect(minHeight(loading)).toBe(minHeight(ready));

		for (const component of [Neighborhoods, Types] as never[]) {
			const empty = html(component, { rows: [], state: 'loading' });
			const full = html(component, {
				rows: [{ region: 'Penha', incidents: 3, fatalities: 0, color: '', type: 'Tiroteio', count: 3 }],
				state: 'ready'
			});
			expect(minHeight(empty)).toBe(minHeight(full));
		}

		const incidents = [incident('2026-01-05', '13:20')];
		expect(
			minHeight(html(HourWeekday as never, { incidents: [], state: 'loading', cap: 2000 }))
		).toBe(minHeight(html(HourWeekday as never, { incidents, state: 'ready', cap: 2000 })));
	});
});
