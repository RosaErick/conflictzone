import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
// `vitest/config` rather than `vite` — it's the export whose `defineConfig`
// knows about the `test` key.
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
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
});
