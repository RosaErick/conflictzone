# Tarefas — As figuras

- [x] Verificar a API de action/attach do Svelte 5.56 instalado (não presumir)
      → é `{@attach fn}` com `Attachment<T> = (node: T) => void | (() => void)`
      (`svelte/attachments`). O `attach` roda o callback **dentro de um efeito**
      (`internal/client/dom/elements/attachments.js`), então ler estado reativo
      lá dentro faz o plot ser destruído e recriado sozinho. `use:` sobrou para
      ações de biblioteca, via `fromAction`.
- [x] `lib/viz/plot.ts`: attachment de montagem + defaults de tema lidos de
      `colors.ts` (mais os tokens de tinta/fio espelhados de `app.css`, pelo
      mesmo motivo que `SURFACE` já era espelhado lá: quem desenha fora do CSS
      precisa do valor absoluto)
- [x] Recriar o plot na troca de tema — sai de graça, porque `theme` é lido
      dentro do attachment. Também redesenha no resize (`ResizeObserver`): Plot
      desenha num tamanho fixo e não é responsivo sozinho
- [x] `FigureState.svelte`: loading/erro/stale/vazio, altura fixa (AC-10, AC-11)
- [x] `lib/query/figures.ts`: timeseries, by-neighborhood, by-type. O fallback
      client-side em erro **duro** mora em `Figures.svelte`, que é quem tem as
      duas fontes na mão — um 503 de dado velho **não** vira fallback: aí o
      estado honesto é "desatualizado", não um número de outra fonte
- [x] `Trend.svelte` — três painéis, escalas y independentes, eixo x só embaixo
      (AC-1, AC-2, AC-3)
- [x] Granularidade derivada do intervalo (AC-5)
- [x] `Neighborhoods.svelte` — barras horizontais, série única, cor não segue rank
      (AC-3, AC-4)
- [x] `Types.svelte` — clique alterna o tipo no filtro global e na URL (AC-8)
- [x] `HourWeekday.svelte` — CSS grid 7×24 reusando `aggregateHourWeekday` e
      `heatmapCellColor`; legenda chama a **mesma** função (AC-6)
- [x] Nota visível de amostra vs. total na hora × dia (AC-7)
- [x] Camada de hover com valor e rótulo em toda figura (AC-9)
- [x] Alternativa não visual dos mesmos números (AC-12)
- [x] Rótulos numéricos tabulares (AC-13)
- [x] `npm run test` verde (264 testes); `npm run check` limpo (0 erros, 0 avisos)
- [x] Verify pass; `not-tested` com motivo abaixo

## Decisões tomadas na implementação

**`Figures.svelte` (um arquivo a mais que o plano).** As quatro figuras são
componentes burros: recebem linhas prontas e o estado do dado, como o `Lede`.
Quem fala com a API é só o `Figures.svelte`. Duas consequências boas: cada figura
é renderizável (e testável) sem `QueryClient`, e a rota liga a camada inteira
numa linha.

**`Types.svelte` não usa Observable Plot.** Ali a barra é um *controle*, não uma
marca: alterna o filtro global, tem estado e precisa ser alcançável por teclado.
Isso é `<button>` — primitivo nativo antes de biblioteca (ADR-006), a mesma
lógica que mantém a hora × dia em CSS grid. Uma marca SVG clicável daria o
clique do mouse e nada mais: nem foco, nem `aria-pressed`, nem leitura de tela.
Efeito colateral: o AC-12 sai de graça nessa figura, porque cada linha já é texto
com o número ao lado.

**Altura do plot de barras × altura reservada.** O plot é dimensionado pelas
linhas que vieram; quem reserva a altura do teto (top 8 + "Outros") é o
`FigureState`. Se o plot esticasse até o teto, um recorte com três bairros
viraria três tarjas gordas.

## Cobertura por critério

| Critério | Onde |
|---|---|
| AC-1 | `lib/viz/plot.test.ts` — domínios y distintos, domínio x idêntico |
| AC-2 | `lib/viz/plot.test.ts` — uma só chave de escala vertical, uma medida por painel |
| AC-3 | `lib/viz/plot.test.ts` (sem escala de cor) + `figures.test.ts` (o título nomeia a medida) |
| AC-4 | `lib/viz/plot.test.ts` (fill constante) + `figures.test.ts` (tipos) |
| AC-5 | `lib/viz/plot.test.ts` |
| AC-6 | `figures.test.ts` — 168 células + 5 amostras de legenda, todas na `DENSITY_RAMP` |
| AC-7 | `figures.test.ts` |
| AC-8 | `figures.test.ts` — `toggleType` + `aria-pressed`; **a metade da URL não é testada aqui** (quem grava é `createFilterState`, coberto pela spec 00-shell, e a ligação depende da rota) |
| AC-9 | `lib/viz/plot.test.ts` (canal `title` do `Plot.tip`) + `figures.test.ts` (`title` das células e das barras de tipo) |
| AC-10 | `figures.test.ts` — as quatro frases, e nenhum dígito em nenhuma |
| AC-11 | `figures.test.ts` — mesmo `min-height` carregando e com dado |
| AC-12 | `figures.test.ts` — tabela nas três figuras de gráfico; o ranking já é texto |
| AC-13 | `figures.test.ts` — `.figure` e células de tabela (o `tabular-nums` está em `app.css`) |

**not-tested (com motivo).** O desenho do Plot em si não entra em teste
automatizado: ele é montado por `{@attach}`, que só roda no cliente, e este
projeto não tem jsdom. O que é testável — a **forma** (escalas, marcas, cor,
tooltip) — está no seam de opções. O desenho foi conferido à mão nos dois temas,
montando os componentes reais no browser contra o dev server.

## Pendências fora da faixa desta tarefa

- `src/routes/+page.svelte` ainda tem a seção "Figuras" vazia. Ligar é uma linha:
  `<Figures {params} selectedTypes={...} onToggleType={...} />` (o exemplo
  completo está no cabeçalho de `Figures.svelte`). **Sem o `onToggleType` o AC-8
  não fecha** — as barras ficam inertes, de propósito.
- Os tokens de tinta e fio (`ink`, `ink-muted`, `ink-faint`, `rule`) foram
  espelhados em `viz/plot.ts`. O lugar natural deles é `viz/colors.ts`, junto do
  `SURFACE`, que já está lá pela mesma razão.
- `docs/design-system.md` e `docs/roadmap.md` ainda não mencionam as figuras.
