# Tarefas — O mapa

## Primeiro: a densidade quebrada

- [x] `lib/query/density.ts` **sem** o gate `Boolean(params?.bbox)` (AC-2)
- [x] Teste no seam da query: a requisição sai sem bbox (AC-1, AC-2) —
      `lib/query/density.test.ts`, via `QueryObserver` real (que respeita
      `enabled`) contra `fetch` espionado. Recolocar o gate deixa 4 testes
      vermelhos; foi verificado.
- [x] Confirmar que `cellForZoom` portado já satisfaz AC-3 antes de reescrever —
      **não existia**: o `lib/map/map.ts` portado só tem a constante fixa
      `DENSITY_CELL`. `cellForZoom` foi escrito em `lib/query/density.ts`
      (a célula é parâmetro de requisição), em degraus discretos porque `cell`
      é chave de cache.

## Casco do mapa

- [x] `Map.svelte` — instância, montagem, desmontagem limpa
- [x] Modo pontos + clustering, quebras 5/10 (AC-4)
- [x] Modo densidade alimentado pelas células (AC-1)
- [x] `Legend.svelte` lendo `lib/viz/colors.ts` (AC-5)
- [x] `Popup.svelte` montado/desmontado no DOM do popup, sem vazamento
      (`mount`/`unmount` do Svelte 5, desmonte no `close` do popup)
- [x] Precedência URL > localStorage > default (AC-9) — o `mapPrefs` portado
      **não tinha teste nem lia a URL**; a precedência virou `resolveMode` /
      `resolveViewport` em `components/map/mapState.ts`, testadas
- [x] Viewport restaurada do `localStorage` (AC-10)
- [x] Busca de bairro + `flyTo` (AC-11) — `<input list>` + `<datalist>`
      (primitivo nativo antes de Melt, ADR-006)
- [x] Foco externo dispara mesmo com coordenada repetida (AC-12) — comparação
      por identidade do pedido, nunca por valor
- [x] `prefers-reduced-motion` → sem animação de câmera (AC-13); a decisão é
      pura (`cameraFor`) e testada, o efeito na câmera real é manual
- [x] Estado de erro próprio do mapa; resto da página sobrevive (AC-14) — manual
- [x] Filtro de tipo na requisição de pontos e densidade (AC-15)

## Coroplético (ADR-009)

- [x] **Verificar arquivo e licença** do GeoJSON (data.rio / IPP) — feito, e o
      resultado foi **não commitar**: o layer "Limite de Bairros"
      (166 polígonos, campo de nome `nome`, `copyrightText` "Prefeitura da
      Cidade do Rio de Janeiro") **não declara licença** legível em lugar
      nenhum da metadata. Sem licença verificada, sem arquivo no repo.
- [ ] Simplificar, medir peso, anotar no ledger do `roadmap.md` — **bloqueado**
      pelo item acima; `roadmap.md` está fora da faixa desta tarefa
- [x] `lib/map/choropleth.ts` — normalização de nome + junção, puro
- [x] Testes de junção, incluindo não-casados (fixture de mão, sem o asset real)
- [x] Pintura por degrau da rampa sequencial (AC-6)
- [x] "Sem dado" distinguível de zero (AC-7) — sem preenchimento + contorno
      tracejado, contra a superfície opaca do zero. A distinção não é por cor.
- [x] `import()` dinâmico do MapLibre e `fetch` do GeoJSON dentro do `onMount`;
      confirmação no chunk de entrada depende da rota montar o mapa (spec 00)
- [ ] Aposentar o centroide-por-média em favor do centroide do polígono —
      depende do asset real; o ledger fica como está

## Fechamento

- [x] `npm run test` verde (207 testes na suíte; 66 nos módulos desta spec); `npm run check` limpo (0 erros)
- [x] AC-13 e AC-14 marcados `not-tested` com motivo (câmera real e falha de
      WebGL não são observáveis no ambiente `node` do Vitest)
- [x] Verify pass: todo AC tem teste que rodou, passou e afirma o comportamento,
      exceto AC-8/AC-13/AC-14 (ver acima)
- [ ] `roadmap.md`: remover o item do bug da densidade; atualizar o ledger —
      **fora da faixa** desta tarefa
