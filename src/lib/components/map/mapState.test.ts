import { describe, expect, it } from 'vitest';
import {
	DEFAULT_MODE,
	DEFAULT_VIEWPORT,
	FOCUS_ZOOM,
	RIO_CENTER,
	cameraFor,
	isDisplayMode,
	resolveMode,
	resolveViewport,
	shouldFly,
	type FocusRequest,
	type Viewport
} from './mapState';

describe('precedência de estado do mapa', () => {
	it('AC-9: o modo da URL vence o do localStorage', () => {
		expect(resolveMode('heatmap', 'pontos')).toBe('heatmap');
		expect(resolveMode('coropletico', 'heatmap')).toBe('coropletico');
	});

	it('AC-9: sem URL, o localStorage vence o default', () => {
		expect(resolveMode(null, 'heatmap')).toBe('heatmap');
		expect(resolveMode(undefined, 'coropletico')).toBe('coropletico');
	});

	it('AC-9: sem URL e sem localStorage, cai no default', () => {
		expect(resolveMode(null, null)).toBe(DEFAULT_MODE);
	});

	it('AC-9: modo inválido na URL não vence — cai para o guardado', () => {
		expect(resolveMode('mapa-3d', 'heatmap')).toBe('heatmap');
		expect(resolveMode('', null)).toBe(DEFAULT_MODE);
	});

	it('AC-9: o coroplético é um modo válido de primeira classe', () => {
		expect(isDisplayMode('coropletico')).toBe(true);
		expect(isDisplayMode('mapa-3d')).toBe(false);
	});
});

describe('viewport', () => {
	const stored: Viewport = { center: [-43.2, -22.9], zoom: 13 };

	it('AC-10: sem viewport na URL, restaura a do localStorage', () => {
		expect(resolveViewport(null, stored)).toEqual(stored);
	});

	it('AC-10: sem nada guardado, abre no Rio', () => {
		expect(resolveViewport(null, null)).toEqual(DEFAULT_VIEWPORT);
		expect(DEFAULT_VIEWPORT.center).toEqual(RIO_CENTER);
	});

	it('AC-9: viewport da URL vence a guardada', () => {
		const fromUrl: Viewport = { center: [-43.9, -22.0], zoom: 10 };
		expect(resolveViewport(fromUrl, stored)).toEqual(fromUrl);
	});
});

describe('foco externo', () => {
	it('AC-12: um pedido novo com as MESMAS coordenadas voa de novo', () => {
		const first: FocusRequest = { lng: -43.2, lat: -22.9 };
		const second: FocusRequest = { lng: -43.2, lat: -22.9 };
		expect(shouldFly(first, second)).toBe(true);
	});

	it('AC-12: o mesmo pedido já atendido não voa duas vezes', () => {
		const request: FocusRequest = { lng: -43.2, lat: -22.9 };
		expect(shouldFly(request, request)).toBe(false);
	});

	it('AC-12: sem pedido, ninguém voa', () => {
		expect(shouldFly(null, null)).toBe(false);
		expect(shouldFly({ lng: -43.2, lat: -22.9 }, null)).toBe(false);
	});

	it('AC-11: voar até um bairro aproxima até o zoom de leitura', () => {
		const move = cameraFor({ lng: -43.25, lat: -22.86 }, 9, false);
		expect(move.center).toEqual([-43.25, -22.86]);
		expect(move.zoom).toBe(FOCUS_ZOOM);
	});

	it('AC-11: voar nunca afasta quem já estava mais perto', () => {
		expect(cameraFor({ lng: -43.25, lat: -22.86 }, 17, false).zoom).toBe(17);
	});

	it('AC-13: com movimento reduzido, a câmera salta em vez de animar', () => {
		expect(cameraFor({ lng: -43.25, lat: -22.86 }, 9, true).animate).toBe(false);
		expect(cameraFor({ lng: -43.25, lat: -22.86 }, 9, false).animate).toBe(true);
	});
});
