import type { Mode } from '$lib/viz/colors';

const STORAGE_KEY = 'cz:theme';

/**
 * O tema, num lugar só.
 *
 * Existia antes como estado local do `Header`, e o resultado era que **nada
 * mais no app sabia qual tema estava ativo**: a grade hora×dia desenhava
 * células brancas sobre fundo escuro, o mapa pintava a paleta clara, e o popup
 * idem. Tudo o que desenha fora do CSS — MapLibre (WebGL não lê CSS var),
 * Observable Plot, a grade em CSS grid — precisa do valor absoluto, e portanto
 * precisa saber o modo.
 *
 * O atributo em `<html>` continua sendo a fonte de verdade para o CSS; este
 * módulo é o espelho reativo dele para quem desenha em JS. O primeiro valor vem
 * do que o script inline do `app.html` já resolveu antes do primeiro paint, e
 * não é recalculado aqui — senão haveria dois lugares decidindo a mesma coisa.
 */
export function createTheme() {
	let mode = $state<Mode>(
		typeof document === 'undefined'
			? 'light'
			: ((document.documentElement.dataset.theme as Mode) ?? 'light')
	);

	return {
		get value() {
			return mode;
		},

		toggle() {
			mode = mode === 'dark' ? 'light' : 'dark';
			document.documentElement.dataset.theme = mode;
			try {
				localStorage.setItem(STORAGE_KEY, mode);
			} catch {
				// Modo privativo ou storage bloqueado: o toggle ainda vale para esta
				// sessão, só não é lembrado. Não vale avisar o usuário disso.
			}
		}
	};
}

export type ThemeState = ReturnType<typeof createTheme>;
