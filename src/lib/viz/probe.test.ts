import { test } from 'vitest';
import { writeFileSync } from 'node:fs';
import { render } from 'svelte/server';
import FigureState from '$lib/components/figures/FigureState.svelte';
import HourWeekday from '$lib/components/figures/HourWeekday.svelte';
import Types from '$lib/components/figures/Types.svelte';
import Trend from '$lib/components/figures/Trend.svelte';

test('probe', () => {
	const out: string[] = [];
	out.push('--- FigureState loading ---');
	out.push(render(FigureState, { props: { state: 'loading', height: 220 } as never }).body);
	out.push('--- HourWeekday ---');
	out.push(
		render(HourWeekday, {
			props: {
				incidents: [
					{ id: '1', date: '2026-01-05', time: '13:20', region: 'x', neighborhood: 'y', type: 't', fatalities: 1, injuries: 0, policePresent: false, latitude: 0, longitude: 0 }
				],
				state: 'ready',
				cap: 2000
			} as never
		}).body.slice(0, 4000)
	);
	out.push('--- Types ---');
	out.push(
		render(Types, {
			props: { rows: [{ type: 'Tiroteio', count: 12, fatalities: 3 }], selected: ['Tiroteio'], onToggle: () => {}, state: 'ready' } as never
		}).body.slice(0, 3000)
	);
	out.push('--- Trend ---');
	out.push(
		render(Trend, {
			props: { points: [{ key: '2026-01-01', label: '01/01', incidents: 320, fatalities: 24, injuries: 61 }], granularity: 'day', state: 'ready' } as never
		}).body.slice(0, 3000)
	);
	writeFileSync('/tmp/claude-1000/-home-erick-Workspace-fogo-cruzado-insights-main/c65fe315-d5cd-49c9-9e15-e896ff97f44a/scratchpad/ssr.html', out.join('\n\n'));
});
