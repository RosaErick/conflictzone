# Plano — As figuras

## Abordagem

Observable Plot para o que é gráfico de verdade; CSS grid para o que não é.
O `TemporalHeatmap` do React já provava que uma grade 7×24 não precisa de
biblioteca — não regredir isso por consistência aparente.

Plot é agnóstico de framework: monta um nó e a gente insere. Em Svelte isso é uma
`action`, não um wrapper de componente:

```svelte
<div {@attach plot(() => Plot.plot({ ... }))}></div>
```

Uma action só, reusada por todas as figuras, que recria o nó quando os dados
mudam e limpa no desmonte. **Verificar a API de attach/action da versão instalada
do Svelte antes de escrever** — Svelte 5.56 é mais novo que o treino de quem
estiver implementando.

## Small multiples da tendência

Três chamadas de `Plot.plot()` empilhadas, cada uma série única, `marginLeft`
igual para os eixos y alinharem opticamente, e só o painel de baixo desenha o
eixo x — os de cima herdam visualmente.

Não usar a faceta do Plot: as três medidas têm escalas diferentes e faceta
compartilha escala. Três plots separados é mais simples e é o que se quer.

## Arquivos

| Arquivo | O quê |
|---|---|
| `src/lib/viz/plot.ts` | a action de montagem do Plot + defaults do tema |
| `src/lib/components/figures/Trend.svelte` | os três painéis (AC-1) |
| `src/lib/components/figures/Neighborhoods.svelte` | barras horizontais, série única |
| `src/lib/components/figures/Types.svelte` | barras, clique alterna o filtro (AC-8) |
| `src/lib/components/figures/HourWeekday.svelte` | CSS grid 7×24 (AC-6, AC-7) |
| `src/lib/components/figures/FigureState.svelte` | loading/erro/stale/vazio (AC-10, AC-11) |
| `src/lib/query/figures.ts` | queries de timeseries, by-neighborhood, by-type |

Agregações já existem e já são testadas em `lib/data/*` — reusar.

## Defaults do tema num lugar só

Plot recebe cor de eixo, grade e fonte por opção. Isso vive em `lib/viz/plot.ts`
lendo `lib/viz/colors.ts`, nunca literal por figura — senão as figuras divergem
entre si e do mapa, que foi o que aconteceu no app anterior antes do `colors.ts`.

Plot não lê CSS var de forma confiável: passar valor absoluto, e reagir à troca
de tema recriando o plot.

## Estados

`FigureState.svelte` desenha `loading | error | stale | empty` com altura fixa
(AC-11) e é o único lugar que decide isso, consumindo `resolveDataState`
(`lib/data/dataState.ts`, já portado e testado). Figura nenhuma inventa o próprio
tratamento de estado.

## Riscos

| Risco | Mitigação |
|---|---|
| Alguém "consertar" os small multiples de volta para 3 linhas num eixo | AC-1 e AC-2 falham; o porquê está na spec |
| Plot vazar nó a cada atualização | A action remove o nó anterior; um teste de montagem/desmonte se virar problema |
| Nota do teto do dado (AC-7) ser removida por poluir o layout | AC-7 falha — é afirmação de honestidade, não enfeite |
| Cor por rank ao ordenar barras | AC-4; série única já resolve por construção |
| Tooltip do Plot ignorando `prefers-reduced-motion` | Sem transição no tooltip |

## Ordem

Depois de `00-shell` (precisa de onde renderizar) e de `01-lede` (as figuras
sustentam a frase; a frase manda no que merece figura). Independente de
`02-map` e `03-datepicker`.
