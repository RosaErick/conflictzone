/**
 * Estado do mapa que **não** é MapLibre: modo de exibição, viewport inicial,
 * pedido de foco e decisão de câmera. Puro (as funções de resolução recebem o
 * que leram, não leem), justamente para que a precedência e o "voa de novo"
 * possam ser afirmados por teste em vez de por inspeção visual.
 *
 * ## Por que existe um módulo aqui e não só `lib/map/mapPrefs.ts`
 *
 * `mapPrefs` guarda a **viewport**, que é o que ele guarda bem. O **modo** é
 * daqui, junto da precedência URL > localStorage > default, que o `mapPrefs`
 * portado nunca implementou apesar do comentário dele sugerir o contrário.
 *
 * A dívida que existia aqui — `MapMode` só conhecer dois modos, e gravar
 * `coropletico` fazer `readMapPrefs()` voltar `null` levando a viewport junto —
 * **foi paga**: o union em `lib/map/map.ts` absorveu o terceiro modo e
 * `isValidMode` é compartilhada. Não há mais valor legado a escrever.
 */
import { MAP_MODES, type MapMode } from '$lib/map/map';
import { readMapPrefs, writeMapPrefs } from '$lib/map/mapPrefs';

/**
 * Alias histórico de `MapMode`. Os três modos agora vivem no módulo puro; este
 * nome continua exportado porque os componentes e testes do mapa o usam.
 */
export type DisplayMode = MapMode;

export const DISPLAY_MODES = MAP_MODES;
export const DEFAULT_MODE: DisplayMode = 'pontos';

/**
 * Rio, e só o Rio (ADR-008).
 *
 * O centro NÃO é o centro geográfico do município (-43.17): partindo dali, o
 * enquadramento gasta metade da tela com o Atlântico e com o fundo da baía, que
 * não têm ocorrência nenhuma. Deslocado para oeste e um pouco ao norte, o
 * retângulo cobre a Zona Oeste, a Baixada e o centro — onde o dado de fato está.
 */
export const RIO_CENTER: [number, number] = [-43.42, -22.88];
export const RIO_ZOOM = 9.4;

const MODE_KEY = 'cz.map.mode.v1';

export interface Viewport {
	center: [number, number];
	zoom: number;
}

export const DEFAULT_VIEWPORT: Viewport = { center: RIO_CENTER, zoom: RIO_ZOOM };

export function isDisplayMode(value: unknown): value is DisplayMode {
	return typeof value === 'string' && (DISPLAY_MODES as readonly string[]).includes(value);
}

/**
 * **URL > localStorage > default** (AC-9). Puro: recebe os dois candidatos já
 * lidos, então a precedência é testável sem `window`.
 */
export function resolveMode(
	fromUrl: string | null | undefined,
	fromStorage: DisplayMode | null
): DisplayMode {
	if (isDisplayMode(fromUrl)) return fromUrl;
	if (fromStorage !== null) return fromStorage;
	return DEFAULT_MODE;
}

/** Mesma precedência para a viewport (AC-10). */
export function resolveViewport(
	fromUrl: Viewport | null | undefined,
	fromStorage: Viewport | null
): Viewport {
	return fromUrl ?? fromStorage ?? DEFAULT_VIEWPORT;
}

/** Lê o modo guardado; `null` quando ausente, inválido ou sem localStorage. */
export function readStoredMode(): DisplayMode | null {
	try {
		const raw = localStorage.getItem(MODE_KEY);
		return isDisplayMode(raw) ? raw : null;
	} catch {
		return null;
	}
}

/** Lê a viewport guardada pelo `mapPrefs` portado. */
export function readStoredViewport(): Viewport | null {
	const prefs = readMapPrefs();
	return prefs ? { center: prefs.center, zoom: prefs.zoom } : null;
}

/**
 * Persiste modo + viewport. Desde que `MapMode` absorveu `coropletico`, o modo
 * vai direto para o `mapPrefs` — sem tradução, e sem o risco de invalidar o
 * registro inteiro (e a viewport com ele) ao gravar um valor que o validador
 * não reconhecia.
 */
export function persistMapState(mode: DisplayMode, viewport: Viewport): void {
	try {
		localStorage.setItem(MODE_KEY, mode);
	} catch {
		/* localStorage indisponível (modo privativo / quota) — sem persistência */
	}
	writeMapPrefs({ mode, center: viewport.center, zoom: viewport.zoom });
}

// --- Foco externo ---------------------------------------------------------

/**
 * Pedido de foco vindo de fora do mapa (clique numa linha, por exemplo).
 *
 * A identidade do **objeto** é o gatilho, não os números. Pedir foco duas vezes
 * na mesma coordenada é um pedido novo e tem que voar de novo (AC-12) — foi
 * exatamente aí que a comparação por valor teria enganado.
 */
export interface FocusRequest {
	lng: number;
	lat: number;
}

/** `true` sempre que chega um pedido diferente do que já foi atendido. */
export function shouldFly(
	handled: FocusRequest | null | undefined,
	incoming: FocusRequest | null | undefined
): boolean {
	if (!incoming) return false;
	return handled !== incoming;
}

// --- Câmera ---------------------------------------------------------------

/** Zoom mínimo ao voar até um ponto — perto o bastante para ler a rua. */
export const FOCUS_ZOOM = 14;

export interface CameraMove {
	center: [number, number];
	zoom: number;
	/** `false` → a câmera salta em vez de animar (AC-13). */
	animate: boolean;
}

/**
 * Para onde e como a câmera vai. `prefers-reduced-motion: reduce` **desliga a
 * animação antes de qualquer `flyTo`** — a checagem é aqui, e não uma esperança
 * de que o MapLibre resolva.
 */
export function cameraFor(
	target: FocusRequest,
	currentZoom: number,
	reducedMotion: boolean
): CameraMove {
	return {
		center: [target.lng, target.lat],
		zoom: Math.max(currentZoom, FOCUS_ZOOM),
		animate: !reducedMotion
	};
}

/** `prefers-reduced-motion: reduce` do leitor. `false` fora do browser. */
export function prefersReducedMotion(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
