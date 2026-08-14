import type { Mode } from '$lib/viz/colors';

const STORAGE_KEY = 'cz:map-theme';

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

	function read(): MapThemePref {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			return isPref(raw) ? raw : 'auto';
		} catch {
			return 'auto';
		}
	}

	return {
		get pref() {
			return pref;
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
