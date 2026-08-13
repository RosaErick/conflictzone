# Spec — As figuras

## O quê

A camada 2 (jornalista): as figuras que **sustentam** a frase do lede. Tendência
no tempo, concentração por bairro, ranking de tipos, e distribuição hora × dia.

## Por quê

O lede afirma; as figuras mostram por quê. Se uma figura não sustenta nenhuma
cláusula possível do lede, ela é decoração e não entra.

## A decisão de forma que muda tudo

**A tendência é small multiples, não um gráfico de três linhas.**

O app anterior plotava incidentes, fatalidades e feridos como três séries num
eixo só. Isso está errado por escala: incidentes vêm em centenas e fatalidades em
dezenas, então fatalidades vira uma linha achatada rente ao zero — presente no
gráfico, ilegível na prática. A saída conhecida é eixo duplo, que é pior ainda.

Três mini-gráficos empilhados, mesmo eixo x, cada um com sua escala y. Ganhos que
se acumulam:

- cada figura vira **série única** → sem legenda, sem risco de confusão de cor
- some o problema de contraste do slot 3 (`design-system.md`), porque nenhuma
  figura precisa de três cores
- é a forma que mais lê como "instrumento", que era o objetivo declarado (ADR-007)

## Fora de escopo

Tabela (`/dados`) · qualquer figura que precise de endpoint que não existe.

## Teto herdado, que a spec tem que respeitar

Nenhum endpoint aceita `neighborhood`; `/stats/` e `/timeseries/` não aceitam
`bbox`. Logo hora × dia é agregação **client-side sobre o fetch capado**
(`take=2000`), não sobre o dataset inteiro. Isso não é detalhe de implementação:
muda o que a figura pode afirmar, e o leitor tem que saber.

## Critérios de aceite

Seams: `lib/data/timeseries.ts`, `regions.ts`, `typeRanking.ts`, `heatmap.ts`
(todos puros, já portados com testes) e os componentes.

### AC-1 — Tendência é small multiples

**Dado** dados de tendência com incidentes, fatalidades e feridos
**Quando** a tendência renderiza
**Então** são três gráficos com escalas y independentes e eixo x compartilhado

### AC-2 — Nenhum gráfico tem dois eixos y

**Dado** qualquer figura do app
**Quando** ela renderiza
**Então** ela não tem duas escalas y

### AC-3 — Série única não tem legenda

**Dado** uma figura de série única (bairro, tipo, cada painel da tendência)
**Quando** ela renderiza
**Então** não há caixa de legenda, e o título nomeia a medida

### AC-4 — Cor não segue rank

**Dado** o ranking de bairros e um filtro que remove o primeiro colocado
**Quando** a figura redesenha
**Então** as barras sobreviventes mantêm a cor que tinham

### AC-5 — Granularidade acompanha o período

**Dado** um recorte de 7 dias e outro de 3 anos
**Quando** a série é pedida
**Então** a granularidade pedida ao backend é apropriada ao intervalo

### AC-6 — Hora × dia usa a rampa sequencial

**Dado** a matriz hora × dia
**Quando** as células pintam
**Então** cada célula usa um degrau de `DENSITY_RAMP` e a legenda usa a **mesma**
função

### AC-7 — O teto do dado é declarado na figura

**Dado** a matriz hora × dia, agregada sobre o fetch capado
**Quando** ela renderiza
**Então** há uma nota visível dizendo que é uma amostra do período, não o total

*Uma figura que parece total e é amostra é uma afirmação falsa em forma de
gráfico.*

### AC-8 — Clicar num tipo filtra

**Dado** o ranking de tipos
**Quando** uma barra é clicada
**Então** aquele tipo é alternado no filtro global, e isso aparece na URL

### AC-9 — Toda figura tem camada de hover

**Dado** qualquer figura
**Quando** o ponteiro passa sobre uma marca
**Então** aparece um tooltip com o valor e o rótulo daquela marca

### AC-10 — Estados de dado honestos

**Dado** cada um de `loading`, `error`, `stale`, `empty`
**Quando** a figura resolve aquele estado
**Então** ela desenha o estado correspondente e **nunca** desenha zeros como se
fossem dado

### AC-11 — Altura estável no carregamento

**Dado** uma figura carregando
**Quando** o dado chega
**Então** a altura da figura não muda

### AC-12 — Figura tem alternativa não visual

**Dado** cada figura
**Quando** um leitor não pode interpretá-la por cor ou forma
**Então** os mesmos números estão acessíveis como texto ou tabela

### AC-13 — Rótulo numérico é tabular

**Dado** qualquer número exibido numa figura
**Quando** ele renderiza
**Então** usa figuras tabulares e não muda de largura ao mudar de valor

## Notas

- `aggregateHourWeekday`, `heatmapCellColor`, `aggregateByNeighborhood`,
  `aggregateByType` e as helpers de `timeseries.ts` **já existem e já são
  testadas**. Reusar; não reimplementar.
- Bairro e tipo têm padrão dual: server-side (`by-neighborhood`, `by-type`, dataset
  inteiro) com fallback client-side em erro. Manter — é degradação graciosa
  deliberada, e o banner de frescor já avisa o leitor.
- Hora × dia era CSS grid puro no React, sem lib. Continuar assim: não vale um
  gráfico do Plot para desenhar uma grade 7×24.
