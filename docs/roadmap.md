# Roadmap — feito, cortado, e atalhos com gatilho

## Feito

- [x] **Scaffold.** SvelteKit 5 (runes) + `adapter-static` (SPA, `fallback:
  index.html`) + Tailwind v4 + Vitest. Config do Kit vive no `vite.config.ts`
  (não há `svelte.config.js` nesta versão).
- [x] **Camada de dados portada do React.** `lib/api/*`, `lib/data/*`,
  `lib/map/*` — só reescrita de import path, **zero mudança de lógica**.
  **76 testes verdes.** Prova a tese do ADR-002: a separação de camadas do repo
  anterior é o que tornou o port barato.
- [x] **Tokens + paleta validada.** `app.css` (`@theme`) + `lib/viz/colors.ts`.
  Rampa sequencial de matiz única substitui a rampa de duas matizes anterior
  (ADR-004).

## Specs

| Spec | Estado |
|---|---|
| [`specs/00-shell/`](specs/00-shell/) | ✅ rotas, tema, URL como estado, proveniência. `/sobre` prerenderizada **verificada na saída do build**. Falta compor as figuras e a tabela |
| [`specs/01-lede/`](specs/01-lede/) | ✅ `buildLede()` puro, AC-1…AC-10 testados, ligado ao recorte (AC-11) |
| [`specs/02-map/`](specs/02-map/) | ✅ densidade consertada e mutation-testada; 3 modos; AC-8 verificado no build. Coroplético pronto mas **sem asset** (licença) |
| [`specs/03-datepicker/`](specs/03-datepicker/) | ✅ regras puras + widget; AC-1…AC-6, AC-8 testados; AC-7/9/10 verificação manual |
| [`specs/04-figures/`](specs/04-figures/) | ✅ tendência em small multiples, bairros, tipos clicáveis, hora×dia; ligadas à rota |
| [`specs/05-dados/`](specs/05-dados/) | ✅ tabela paginada e ordenável, modal em `<dialog>`, export CSV/JSON |

### Bugs de ambiente e de cascata (resolvidos)

- **CORS + porta do Vite.** A allowlist do backend só libera `localhost:5173` e
  `:8080`; quando a 5173 está ocupada o Vite desliza em silêncio e **toda**
  chamada falha. Resolvido com proxy `/api` no dev — mesma origem, funciona em
  qualquer porta.
- **Worker do MapLibre 404 no dev.** `optimizeDeps.exclude` — o pre-bundler
  reescrevia o `new Worker(new URL())` para um arquivo que nunca emitia.
- **Container do mapa com altura 0.** A folha do MapLibre não tem `@layer`, e
  CSS sem layer vence CSS em layer: `.maplibregl-map{position:relative}`
  sobrescrevia `.absolute` do Tailwind. Vale para o popup e os controles também
  — por isso o cromo deles é pintado fora de `@layer`.
- **🐛 Data em UTC + hora local no mesmo registro.** `transformOccurrence`
  (portado do React) montava `date` com `toISOString()` e `time` com
  `toTimeString()`. O par não correspondia a instante nenhum: em São Paulo,
  `2026-08-13T01:00:00Z` virava `2026-08-13 22:00` em vez de `2026-08-12 22:00`
  — **um dia inteiro de erro** para toda ocorrência entre 21h e meia-noite, que
  é a faixa de pico. Contaminava a tabela, o `filterByTimeOfDay` e a grade
  hora×dia (a madrugada era empurrada para o dia seguinte). Corrigido para
  componentes locais nos dois campos, e **mutation-testado**: reintroduzir a
  mistura derruba 2 testes.
- **Tokens de tema paralelos.** `--color-ink-dark` gerava um utilitário separado
  que ninguém usava; o tema escuro agora redefine os **mesmos** tokens.

### Defeitos de spec achados na implementação

Registro porque criterio ruim é bug de spec, não de código:

- **`01-lede` AC-10 não falha sozinho.** Com piso de 30, um período anterior
  zerado já é silenciado pelo AC-3 — AC-10 é subconjunto do AC-3. Guarda mantida
  como defesa em profundidade, mas não conta como cobertura independente.
- **`03-datepicker` AC-3/AC-4 diziam "rejeitada ou presa".** Critério com "ou"
  não é falsificável. Separado: digitado é rejeitado, preset/calendário é preso.
- **`02-map` afirmava que `cellForZoom` e a precedência do `mapPrefs` já estavam
  portados e testados.** Os dois eram falsos: `cellForZoom` nunca existiu no
  React (ver acima) e `mapPrefs` não tem teste nem lê a URL, apesar do
  comentário no topo dele descrever a precedência como se implementasse. A spec
  mandava *"confirmar antes de reimplementar"* — foi só por isso que o erro não
  virou código faltando.
- **`04-figures`** já nasceu corrigindo a forma da tendência (small multiples em
  vez de três séries num eixo) — ver a spec.
- **`02-map` AC-1 caiu inteiro** (`superseded by AC-16`). Ele mandava alimentar o
  heatmap com a grade do `/density/`; a camada `heatmap` já faz a própria
  estimativa de densidade, então a grade binava o dado duas vezes e desenhava um
  reticulado regular. O AC-1 estava certo sobre o bug e errado sobre o remédio.

## Cortado deliberadamente (ADR-010)

Onboarding tour · toggle comparar-períodos · toggle denso/confortável · tabela na
superfície principal (vai para `/dados`) · timeline do mapa (só volta com
auto-play).

## Herdado do repo React — resolvido

- [x] **🐛 Densidade do mapa nunca funcionou.** `useDensity` exigia
  `Boolean(params?.bbox)`, mas o chamador passava sem bbox de propósito. A query
  **nunca habilitou** e `/occurrences/density/` não era chamado por ninguém.
  Corrigido: o único gate agora é o modo do mapa. **Mutation-testado** —
  reintroduzir a condição derruba 4 testes (AC-1, os dois AC-2, AC-15) e
  removê-la deixa verde de novo, então o teste mede o bug e não é só rótulo.
- [x] **CSS do MapLibre duplicado.** O `import()` dinâmico do CSS era processado
  pelas duas passadas do build e emitia duas cópias de 83 kB diferindo só em
  prefixo `-webkit-`; uma ficava órfã. CSS virou import estático (o JS continua
  dinâmico, que é o que importa para o AC-8). Build 1,5M → 1,4M.
- [x] **Dívida do `MapMode`.** O union só conhecia dois modos; gravar
  `coropletico` fazia `readMapPrefs()` devolver `null` e **levar a viewport
  junto**. Union e `isValidMode` unificados no módulo puro.

### 🚨 O roadmap do React mente sobre `cellForZoom`

Ele marca **`[x]` feito**: *"`cell` adaptativo no heatmap — `cellForZoom`
(`lib/map.ts`) em faixas (0.02 / 0.01 / 0.005)"*. **Essa função não existe em
lugar nenhum daquele repositório.** O app manda `DENSITY_CELL = 0.01` fixo.

Então a densidade do React estava quebrada em três camadas ao mesmo tempo: a
query nunca habilitava, a célula era fixa apesar do doc afirmar o contrário, e
eu propaguei a afirmação falsa para a spec `02-map` antes de conferir. Escrito
aqui porque é o caso exemplar do que o `CLAUDE.md` quer dizer com *doc
desatualizado = bug* — o doc não estava desatualizado, estava **errado desde o
começo**, e custou tempo de quem confiou nele.

`cellForZoom` agora existe de verdade, em `lib/query/density.ts`, em degraus
discretos (a célula é chave de cache; contínua refetcharia a cada clique da
roda do mouse).

## Enriquecimento do mapa (feito)

- [x] **Ícones por família de tipo** (ADR-015) — 5 famílias, cor por gravidade.
- [x] **Anotação editorial** — os três bairros de topo nomeados sobre o mapa.
- [x] **Legenda que filtra** — clicar numa gravidade acende/apaga no mapa.
- [x] **Linha do tempo com auto-play** — o item que a ADR-010 tinha cortado "até
  ter auto-play". Escopada só ao mapa.
- [x] **Ligação tabela ↔ mapa** — "ver no mapa" numa linha leva a câmera até a
  ocorrência e a destaca com um anel no acento. Anel, e não troca de cor da
  marca: trocar a cor mentiria sobre a gravidade, que é o que a cor significa.
- [x] **Seletor de basemap** (ADR-016) — Mínimo / Detalhado / OSM completo.
- [x] **Comparação entre períodos** (ADR-018) — duas leituras da mesma
  comparação: **cortina** (o campo de calor de cada período, revelado ao
  arrastar) e **diferença** (onde subiu e onde caiu). Dois períodos escolhidos,
  com atalhos, avisos editoriais, deep-link e estados de falha.
- [x] **Lede rotativo** (ADR-017) — várias leituras do mesmo recorte, 4 s cada,
  pausável no próprio texto, com dissolvência.

## Descoberto ao preparar o deploy — resolvido

- [x] **Worker do MapLibre dava 404 no build de produção.** O `optimizeDeps.exclude`
  consertou só o `dev`. Em produção o MapLibre monta a URL do worker em runtime a
  partir do `import.meta.url` do bundle — padrão dinâmico demais para o Vite
  analisar —, então o arquivo nunca era emitido e o mapa ficava em "Carregando o
  mapa…" para sempre. Nunca tinha aparecido porque nada até aqui rodava o build
  servido. Corrigido com `?worker&url` + `worker: { format: 'es' }` (o worker é
  ESM e importa um irmão) e `setWorkerUrl`. Verificado servindo o build sob
  subcaminho: zero 404, o mapa carrega.

## Bloqueado

- [ ] **Coroplético — asset de bairros.** Fonte confirmada real: data.rio / IPP,
  `PCRJ::limite-de-bairros`, 166 polígonos, campo de nome `nome`,
  `copyrightText` "Prefeitura da Cidade do Rio de Janeiro". **Nenhuma licença é
  declarada na metadata da camada** — sem CC-BY, sem ODbL, sem termos. O Decreto
  Rio 38.474/2014 institui dados abertos e uma thread de 2014 do OSM alega ODbL,
  mas nenhum dos dois é declaração de licença anexada a este dataset. **Arquivo
  não baixado, não medido e não commitado.** O código do coroplético está pronto
  e testado contra fixture; `Map.svelte` busca `/bairros-rio.geojson` em runtime
  e degrada com mensagem visível quando ausente. **Decisão sua:** aceitar o risco
  de licença, pedir esclarecimento ao IPP, ou procurar outra fonte.
- [ ] **Centroide de bairro pelo polígono** — depende do asset acima.

- [ ] **Publicar no GitHub Pages.** O lado do frontend está pronto e verificado
  com build real (`paths.base` por `BASE_PATH`, links internos com `{base}`,
  `.nojekyll`, workflow com `check` + testes como gate, fallback SPA em
  `404.html`). **Bloqueio:** a API responde só em HTTP e o Pages serve só em
  HTTPS — o navegador bloqueia *mixed content* e o site sobe sem dado nenhum.
  Não há contorno no cliente. Falta também CORS para a origem do Pages, e o repo
  ainda não tem remote. Runbook completo, com as medições, em `deploy.md`
  (ADR-019). **Gatilho:** TLS na API.

- [ ] **Export de imagem do mapa.** Exige `preserveDrawingBuffer: true`, que tem
  custo contínuo de performance. **Gatilho:** demanda real.
- [ ] **Acessibilidade & i18n.** Strings PT-BR hardcoded. Adiado, como no React.

## Fora de escopo agora

**Backend.** Nenhuma mudança de API neste ciclo. Feature que precisa de endpoint
novo vira issue no repo da API. Lista de pedidos que valem uma issue, em ordem
de valor:

1. Agregação hora×dia server-side (hoje é client-side sobre o fetch capado)
2. `neighborhood` como query param — destrava série e stats por bairro sem cap
3. `bbox` em `/stats/` e `/timeseries/` — destrava "estatística da área visível"
4. GeoJSON de bairros (opcional agora que o ADR-009 resolve por asset estático)

**Dívida operacional herdada:** a VM de produção roda backend anterior a
`by-neighborhood` / `by-type` / `ordering`. Os dois endpoints respondem 404 e o
fallback client-side está carregando o app em silêncio. Independe deste repo, mas
afeta o que se vê em produção.

## Atalhos deliberados (ledger) — com gatilho de upgrade

| Atalho | Teto atual | Gatilho de upgrade |
|---|---|---|
| `take=2000` no fetch do mapa | só o que está em memória para clustering em zoom baixo | volume → clustering server-side |
| Heatmap temporal no cliente | mesmo teto `take=2000` | endpoint de agregação hora×dia |
| Série/stats por bairro no cliente | **nenhum endpoint aceita `neighborhood`**; `/stats/` e `/timeseries/` não aceitam `bbox` | param `neighborhood` ou `bbox` nesses endpoints |
| Time-of-day filtrado no cliente | contagem por página varia com o filtro ativo | API ganhar parâmetro de hora |
| Centroide de bairro pela média dos pontos carregados | "bom o bastante para voar até lá", não geodésico | coroplético (ADR-009) dá o centroide real do polígono |
| Fontes via Google Fonts `<link>` | request de terceiro no caminho crítico | `@fontsource` self-hosted |
| Clustering no cliente | só o que está em memória | volume → `ST_ClusterDBSCAN` server-side |
