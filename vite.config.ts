import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
// `vitest/config` rather than `vite` — it's the export whose `defineConfig`
// knows about the `test` key.
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
	// `.env.local` is NOT on process.env inside this file — Vite only exposes it
	// to client code via import.meta.env. Reading it here needs loadEnv, and
	// getting that wrong is silent: the target falls back to a dead localhost and
	// every proxied request answers 502.
	const env = loadEnv(mode, process.cwd(), '');
	const apiTarget = env.VITE_API_URL || 'http://127.0.0.1:8000';

	return {
		// MapLibre spawns its tile worker with `new Worker(new URL(...))`. Vite's
		// dep pre-bundler rewrites that URL to a file it never emits, so in dev the
		// worker 404s at
		//   /node_modules/.vite/deps/maplibre-gl-worker.mjs
		// The failure is silent in the worst way: the canvas IS created, no error
		// event fires, but no tile is ever decoded — so the map sits on
		// "Carregando o mapa…" forever and looks like a data problem. Excluding
		// maplibre from pre-bundling leaves its worker URL intact.
		optimizeDeps: { exclude: ['maplibre-gl'] },

		// O worker do MapLibre é ESM e importa um irmão (`maplibre-gl-shared.mjs`).
		// No formato IIFE padrão do Vite esse import não sobrevive; em `es` o
		// worker sai como módulo e o irmão entra no bundle dele.
		worker: { format: 'es' },

		server: {
			proxy: {
				// `/api/occurrences/stats/` → `<apiTarget>/occurrences/stats/`.
				// Same-origin from the browser's point of view, so a dev server on
				// any port works — the backend's CORS allowlist stops mattering in
				// dev. See src/lib/api/config.ts for why this exists at all.
				'/api': {
					target: apiTarget,
					changeOrigin: true,
					rewrite: (path) => path.replace(/^\/api/, '')
				}
			}
		},

		plugins: [
			tailwindcss(),
			sveltekit({
				/**
				 * Caminho base do app.
				 *
				 * Vazio em dev e em qualquer host que sirva na raiz. No GitHub Pages
				 * de **projeto** o site fica em `usuario.github.io/<repo>/`, e sem
				 * isto todo asset resolve para a raiz do domínio e dá 404 — o site
				 * sobe e não carrega JS nenhum.
				 *
				 * Vem de `BASE_PATH` para o workflow poder passar `/<repo>` sem
				 * ninguém editar código. Site de usuário/organização ou domínio
				 * próprio servem na raiz e não precisam de nada.
				 */
				// O tipo exige `''` ou algo começando com `/`; um env solto é `string`.
				paths: { base: (env.BASE_PATH ?? '') as '' | `/${string}` },
				compilerOptions: {
					// Runes mode for our own code; libraries keep their own setting.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},

				// Static SPA: no server, no SSR runtime, R$0 hosting. `fallback` serves
				// index.html for every non-prerendered route so client routing works on
				// a dumb static host. `/sobre` is prerendered to real HTML (see its
				// +page.ts) because it's the one page worth being crawlable.
				adapter: adapter({ fallback: 'index.html' })
			})
		],

		test: {
			// Pure modules under src/lib are the test surface (same discipline as the
			// React app): no network. jsdom only where a component test genuinely
			// needs a DOM.
			include: ['src/**/*.{test,spec}.ts'],
			environment: 'node'
		}
	};
});
