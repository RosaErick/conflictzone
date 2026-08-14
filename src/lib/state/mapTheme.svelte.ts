import type { Mode } from '$lib/viz/colors';

const STORAGE_KEY = 'cz:map-theme';
const STYLE_KEY = 'cz:map-style';

/**
 * Estilos de basemap, todos **keyless** do OpenFreeMap — custo R$0 é lei
 * (ADR-005). MapTiler foi verificado e responde 403 sem chave: é pago, e está
 * fora por isso, não por preferência técnica.
 *
 * `minimo` é o padrão de propósito. Cartografia editorial usa basemap mínimo
 * para o DADO saltar: `positron` tem 55 camadas contra 119 do `bright`. Quem
 * quiser o OSM completo escolhe — mas a página não abre assim.
 */
export const MAP_STYLES = {
	minimo: { light: 'positron', dark: 'dark', label: 'Mínimo' },
	detalhado: { light: 'liberty', dark: 'liberty', label: 'Detalhado' },
	completo: { light: 'bright', dark: 'bright', label: 'OSM completo' }
} as const;

export type MapStyleKey = keyof typeof MAP_STYLES;

const isStyle = (v: unknown): v is MapStyleKey =>
	typeof v === 'string' && v in MAP_STYLES;

/** URL do estilo para uma escolha + modo de tema. */
export function styleUrl(key: MapStyleKey, mode: Mode): string {
	const entry = MAP_STYLES[key];
	return `https://tiles.openfreemap.org/styles/${entry[mode]}`;
}

/** `auto` acompanha a página; `light`/`dark` fixam o mapa independente dela. */
export type MapThemePref = 'auto' | Mode;

const isPref = (v: unknown): v is MapThemePref =>
	v === 'auto' || v === 'light' || v === 'dark';

/**
 * Tema **do mapa**, separado do tema da página.
 *
 * Por que separar: o basemap é uma imagem, não interface. Quem lê a página no
 * escuro nem sempre quer o mapa escuro — o basemap claro tem mais contraste com
 * os pontos e é o que as redações usam para publicar. E o inverso também vale:
 * página clara com mapa escuro faz o campo de calor saltar.
 *
 * `auto` é o padrão e é o comportamento antigo (segue a página), então quem não
 * mexer não percebe diferença. A preferência é persistida à parte do tema da
 * página; uma coisa não sobrescreve a outra.
 */
export function createMapTheme(pageTheme: () => Mode) {
	let pref = $state<MapThemePref>(read());
	let style = $state<MapStyleKey>(readStyle());

	function read(): MapThemePref {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			return isPref(raw) ? raw : 'auto';
		} catch {
			return 'auto';
		}
	}

	function readStyle(): MapStyleKey {
		try {
			const raw = localStorage.getItem(STYLE_KEY);
			return isStyle(raw) ? raw : 'minimo';
		} catch {
			return 'minimo';
		}
	}

	return {
		get pref() {
			return pref;
		},

		get style() {
			return style;
		},

		/** A URL efetiva do basemap — estilo escolhido no modo efetivo. */
		get styleUrl() {
			return styleUrl(style, pref === 'auto' ? pageTheme() : pref);
		},

		setStyle(next: MapStyleKey) {
			style = next;
			try {
				localStorage.setItem(STYLE_KEY, next);
			} catch {
				// Modo privativo: vale para a sessão, só não é lembrado.
			}
		},

		/** O modo efetivo — é isto que o mapa pinta. */
		get value(): Mode {
			return pref === 'auto' ? pageTheme() : pref;
		},

		set(next: MapThemePref) {
			pref = next;
			try {
				localStorage.setItem(STORAGE_KEY, next);
			} catch {
				// Modo privativo: vale para a sessão, só não é lembrado.
			}
		}
	};
}

export type MapThemeState = ReturnType<typeof createMapTheme>;
