/**
 * O seam de forma das figuras: os construtores de opções do Observable Plot.
 *
 * Testar aqui (e não no DOM) é de propósito — `trendPanels`, `trendPanelOptions`
 * e `barOptions` são puros, então a decisão de forma que a spec 04-figures
 * protege (small multiples, escala única, série única, cor que não segue rank)
 * fica falsificável sem browser.
 *
 * O teste do AC-5 mora neste arquivo por restrição de faixa da tarefa (só
 * `viz/*.test.ts` e `components/figures/*.test.ts`); o seam que ele exercita é
 * `lib/query/figures.ts`.
 */
import { describe, expect, test } from 'vitest';
import {
	barOptions,
	niceCeil,
	plotTheme,
	trendPanelOptions,
	trendPanels,
	type BarRow
} from '$lib/viz/plot';
import { granularityForRange } from '$lib/query/figures';
import { serverGranularity, type TrendPoint } from '$lib/data/timeseries';
import { SINGLE } from '$lib/viz/colors';

// Incidentes em centenas, fatalidades em dezenas — a assimetria que motiva os
// small multiples. Num eixo só, a série de fatalidades encosta no zero.
const points: TrendPoint[] = [
	{ key: '2026-01-01', label: '01/01', incidents: 320, fatalities: 24, injuries: 61 },
	{ key: '2026-01-02', label: '02/01', incidents: 280, fatalities: 12, injuries: 44 },
	{ key: '2026-01-03', label: '03/01', incidents: 410, fatalities: 31, injuries: 70 }
];

const markNames = (options: { marks?: unknown[] }) =>
	(options.marks ?? []).map((mark) => (mark as object).constructor.name);

describe('tendência', () => {
	test('AC-1: a tendência é small multiples — escalas y independentes, eixo x compartilhado', () => {
		const panels = trendPanels(points);
		expect(panels.map((panel) => panel.measure)).toEqual([
			'incidents',
			'fatalities',
			'injuries'
		]);

		const options = panels.map((panel, i) =>
			trendPanelOptions(panel, { width: 600, showAxis: i === panels.length - 1 })
		);

		// Uma escala y por painel, derivada do máximo daquela medida — não há um
		// domínio y comum que achate fatalidades contra incidentes.
		const yDomains = options.map((option) => option.y?.domain);
		expect(yDomains[0]).toEqual([0, 500]); // incidentes (máx 410)
		expect(yDomains[1]).toEqual([0, 50]); // fatalidades (máx 31)
		expect(yDomains[2]).toEqual([0, 100]); // feridos (máx 70)
		expect(new Set(yDomains.map((domain) => JSON.stringify(domain))).size).toBe(3);

		// O eixo x, ao contrário, é o mesmo nos três: mesmos buckets, mesma ordem,
		// mesma margem esquerda (é o que alinha os painéis opticamente).
		const keys = points.map((point) => point.key);
		for (const option of options) {
			expect(option.x?.domain).toEqual(keys);
			expect(option.marginLeft).toBe(options[0].marginLeft);
		}

		// Só o painel de baixo desenha o eixo x; os de cima herdam visualmente.
		expect(options[0].x?.axis).toBeNull();
		expect(options[1].x?.axis).toBeNull();
		expect(options[2].x?.axis).toBe('bottom');
	});

	test('AC-2: nenhum painel tem dois eixos y', () => {
		const panels = trendPanels(points);

		for (const panel of panels) {
			const options = trendPanelOptions(panel, { width: 600 });

			// Uma única escala vertical declarada...
			expect(Object.keys(options).filter((key) => /^y/i.test(key))).toEqual(['y']);
			// ...e uma única medida no painel, que é o que impede a tentação.
			expect(Object.keys(panel.data[0])).toEqual(['key', 'label', 'value']);
			expect(markNames(options).filter((name) => name === 'Line')).toHaveLength(1);
		}
	});

	test('AC-3: painel de série única não tem legenda, e o título nomeia a medida', () => {
		const panels = trendPanels(points);
		expect(panels.map((panel) => panel.title)).toEqual(['Ocorrências', 'Mortos', 'Feridos']);

		for (const panel of panels) {
			const options = trendPanelOptions(panel, { width: 600 }) as Record<string, unknown>;
			// Sem escala de cor não há o que legendar: a cor é constante da marca.
			expect(options.color).toBeUndefined();
			expect(options.legend).toBeUndefined();
		}
	});

	test('AC-4: a cor do painel segue a medida, não a posição no ranking', () => {
		const panels = trendPanels(points);
		const byMeasure = new Map(panels.map((panel) => [panel.measure, panel.color]));

		// Um recorte em que "feridos" passa "incidentes" não troca as cores: o slot
		// é atribuído pela entidade (ADR-004), e ordem nenhuma entra na conta.
		const flipped = trendPanels([
			{ key: '2026-01-01', label: '01/01', incidents: 3, fatalities: 1, injuries: 900 }
		]);

		for (const panel of flipped) {
			expect(panel.color).toBe(byMeasure.get(panel.measure));
		}
		expect(new Set(panels.map((panel) => panel.color)).size).toBe(3);
	});

	test('AC-9: o painel tem camada de hover com valor e rótulo', () => {
		const panel = trendPanels(points)[0];
		const options = trendPanelOptions(panel, { width: 600 });
		expect(markNames(options)).toContain('Tip');

		const tip = (options.marks ?? []).find(
			(mark) => (mark as object).constructor.name === 'Tip'
		) as { channels?: { title?: { value?: (d: unknown) => string } } };
		const title = tip.channels?.title?.value;
		expect(typeof title).toBe('function');
		expect(title?.(panel.data[0])).toContain('01/01'); // rótulo da marca
		expect(title?.(panel.data[0])).toContain('320'); // valor da marca
	});
});

describe('barras de série única', () => {
	const rows: BarRow[] = [
		{ label: 'Complexo do Alemão', value: 90 },
		{ label: 'Penha', value: 40 },
		{ label: 'Bangu', value: 12 }
	];

	const fillOf = (options: ReturnType<typeof barOptions>) =>
		((options.marks ?? []).find((mark) => (mark as object).constructor.name === 'BarX') as {
			fill?: string;
		}).fill;

	test('AC-3: a figura de barras não tem legenda', () => {
		const options = barOptions(rows, { width: 600, rows: 9 }) as Record<string, unknown>;
		expect(options.color).toBeUndefined();
		expect(options.legend).toBeUndefined();
		// O rótulo de cada barra está no eixo y, e o valor vai direto na ponta.
		expect((options.y as { domain?: string[] }).domain).toEqual(rows.map((row) => row.label));
		expect(markNames(options as { marks?: unknown[] })).toContain('Text');
	});

	test('AC-4: remover o primeiro colocado não repinta as barras que sobraram', () => {
		const before = fillOf(barOptions(rows, { width: 600, rows: 9 }));
		const after = fillOf(barOptions(rows.slice(1), { width: 600, rows: 9 }));

		// Uma cor só para todas as barras, vinda de SINGLE: não existe escala por
		// categoria nem por posição, então não há como o filtro repintar ninguém.
		expect(before).toBe(SINGLE.light);
		expect(after).toBe(before);
		expect(fillOf(barOptions(rows, { width: 600, rows: 9, mode: 'dark' }))).toBe(SINGLE.dark);
	});

	test('AC-9: a figura de barras tem camada de hover com valor e rótulo', () => {
		const options = barOptions(rows, { width: 600, rows: 9, noun: 'ocorrências' });
		const tip = (options.marks ?? []).find(
			(mark) => (mark as object).constructor.name === 'Tip'
		) as { channels?: { title?: { value?: (d: unknown) => string } } };

		const title = tip?.channels?.title?.value;
		expect(typeof title).toBe('function');
		expect(title?.(rows[0])).toContain('Complexo do Alemão');
		expect(title?.(rows[0])).toContain('90');
	});
});

describe('granularidade', () => {
	test('AC-5: a granularidade pedida ao backend acompanha o intervalo', () => {
		// 7 dias em bucket mensal seria uma barra só.
		expect(granularityForRange({ initialdate: '2026-01-01', finaldate: '2026-01-07' })).toBe(
			'day'
		);
		// 3 anos em bucket diário seriam mais de mil pontos ilegíveis.
		expect(granularityForRange({ initialdate: '2023-01-01', finaldate: '2026-01-01' })).toBe(
			'month'
		);
		expect(granularityForRange({ initialdate: '2026-01-01', finaldate: '2026-06-30' })).toBe(
			'week'
		);
		// Intervalo aberto não dá para medir: cai no que não explode em nada.
		expect(granularityForRange({})).toBe('month');

		// "Ano" não é granularidade do servidor — vai como mês e é somada no cliente.
		expect(serverGranularity(granularityForRange({}))).toBe('month');
		expect(
			serverGranularity(granularityForRange({ initialdate: '2020-01-01', finaldate: '2026-01-01' }))
		).toBe('month');
	});
});

describe('utilitários', () => {
	test('niceCeil arredonda para 1, 2 ou 5 × 10ⁿ', () => {
		expect(niceCeil(0)).toBe(1);
		expect(niceCeil(31)).toBe(50);
		expect(niceCeil(410)).toBe(500);
		expect(niceCeil(1)).toBe(1);
		expect(niceCeil(180)).toBe(200);
	});

	test('o tema do plot lê valores absolutos (Plot não resolve CSS var)', () => {
		const theme = plotTheme('dark');
		for (const value of [theme.ink, theme.faint, theme.rule, theme.single, theme.surface]) {
			expect(value).toMatch(/^#[0-9a-f]{6}$/i);
		}
		expect(theme.series).toHaveLength(3);
	});
});
