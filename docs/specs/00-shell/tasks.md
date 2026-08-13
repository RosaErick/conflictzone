# Tarefas — O casco

- [ ] `+layout.svelte`: QueryClient provider, cabeçalho, rodapé
- [ ] `lib/query/client.ts` com `shouldRetryQuery` portado (sem retry em 4xx/503)
- [ ] `Header.svelte`: marca, **escopo "Rio de Janeiro" declarado**, toggle de tema
      (AC-12)
- [ ] Toggle de tema: `localStorage` + `data-theme`; escolha vence sistema (AC-7, AC-9)
- [ ] Conferir que o script inline do `app.html` evita o flash (AC-8)
- [ ] `lib/state/filters.svelte.ts`: URL → estado → URL, unidirecional com guarda
- [ ] `goto(..., { replaceState, keepFocus, noScroll })` (AC-3, AC-5)
- [ ] Data inválida na URL cai no padrão (AC-6)
- [ ] `+page.svelte` com a ordem vertical; lede e mapa acima dos controles (AC-1)
- [ ] `Provenance.svelte`: fonte + frescor, sem interação (AC-13)
- [ ] `sobre/+page.ts` com `prerender = true`; conferir no build (AC-10)
- [ ] `dados/+page.svelte`: tabela, paginação e ordenação server-side, export
- [ ] `+error.svelte`
- [ ] Conferir rota direta em host estático (AC-11)
- [ ] Revisar: nenhum `load()` chama API (AC-14)
- [ ] `npm run test` verde; `npm run check` limpo; `npm run build` verde
- [ ] Verify pass; marcar `not-tested` com motivo onde for manual
