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

## A fazer — specs escritas

| Spec | O quê |
|---|---|
| [`specs/00-shell/`](specs/00-shell/) | Casco: layout em camadas, tema, rotas, URL como estado |
| [`specs/01-lede/`](specs/01-lede/) | A frase computada + os pisos que a calam |
| [`specs/02-map/`](specs/02-map/) | Paridade do mapa + coroplético + consertar a densidade |
| [`specs/03-datepicker/`](specs/03-datepicker/) | Seletor de período, paridade integral |

## Cortado deliberadamente (ADR-010)

Onboarding tour · toggle comparar-períodos · toggle denso/confortável · tabela na
superfície principal (vai para `/dados`) · timeline do mapa (só volta com
auto-play).

## Herdado do repo React — resolver aqui

- [ ] **🐛 Densidade do mapa nunca funcionou.** `useDensity` exigia
  `Boolean(params?.bbox)`, mas o chamador passava sem bbox de propósito
  ("densidade da cidade inteira"). A query **nunca habilitou**: o modo heatmap
  vinha caindo silenciosamente em pesar os 2.000 pontos crus, e
  `/occurrences/density/` não era chamado por ninguém. Paridade do mapa aqui
  significa paridade com a **intenção**, não com o comportamento. → `specs/02-map`
- [ ] **Coroplético.** Deixa de ser ⛔ de backend e vira asset estático
  (ADR-009). Verificar arquivo e licença do data.rio/IPP antes de commitar.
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
