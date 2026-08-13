# Spec — O lede computado

## O quê

Uma frase, calculada do recorte de filtro corrente, acima de qualquer visual.
Afirma magnitude, direção contra o período anterior, e concentração espacial —
nada além disso.

> Nos últimos 30 dias: **412 ocorrências** no Rio de Janeiro, **8% acima** dos 30
> dias anteriores. **Complexo do Alemão** concentra **6%** do total.

## Por quê

É o que separa instrumento explicativo de console com boa tipografia (ADR-001).
Sem isso, a página volta a ser um monte de widgets e o leitor tem que derivar o
achado sozinho — que é exatamente o que morador e jornalista não vão fazer.

## Responsabilidade editorial

Afirmar sobre dado de violência não é neutro. Um lede errado é pior que nenhum.
Daí os pisos: **abaixo do piso, o lede não aparece** — não aparece com ressalva.
Silêncio, não hedge.

Proibido: linguagem causal ("por causa de"), adjetivo de intensidade ("dispara",
"explode", "alarmante"), qualquer projeção. O lede reporta aritmética.

## Fora de escopo

- Explicar *por que* os números mudaram
- Comparar com outras cidades (escopo é Rio — ADR-008)
- Qualquer número que não venha de `/stats/`, `/timeseries/` ou
  `/occurrences/by-neighborhood/`

## Critérios de aceite

Seam: `buildLede(input): Lede | null` — função pura em
`lib/data/lede.ts`. Recebe stats do período, stats do período anterior,
breakdown por bairro e o `DataState`; devolve as partes da frase ou `null`.

### AC-1 — Afirma magnitude no caminho feliz

**Dado** stats com 412 ocorrências num período de 30 dias e `DataState` `ready`
**Quando** o lede é construído
**Então** ele reporta a contagem 412 e o período

### AC-2 — Afirma direção contra o período anterior

**Dado** 412 ocorrências no período e 381 no período imediatamente anterior de
mesma duração
**Quando** o lede é construído
**Então** ele reporta uma variação de +8% (arredondada ao inteiro) com direção
"acima"

### AC-3 — Cala a variação abaixo do piso de volume

**Dado** 9 ocorrências no período e 8 no anterior
**Quando** o lede é construído
**Então** ele não faz nenhuma afirmação de variação

*Piso: menos de 30 ocorrências em **qualquer** dos dois períodos. Uma alta de 12%
sobre 8→9 é ruído apresentado como achado.*

### AC-4 — Cala a variação sem período anterior comparável

**Dado** um período sem início ou sem fim delimitado
**Quando** o lede é construído
**Então** ele reporta magnitude e não faz afirmação de variação

### AC-5 — Afirma concentração quando o topo se destaca

**Dado** um breakdown onde o bairro do topo tem ≥ 5% do total e ≥ 10 ocorrências
**Quando** o lede é construído
**Então** ele nomeia esse bairro e sua participação percentual

### AC-6 — Cala a concentração quando o topo não se destaca

**Dado** um breakdown onde o bairro do topo tem 3% do total
**Quando** o lede é construído
**Então** ele não faz nenhuma afirmação de concentração

### AC-7 — Silêncio total em dado obsoleto

**Dado** `DataState` `stale` (o 503 de obsolescência do backend)
**Quando** o lede é construído
**Então** ele devolve `null`

### AC-8 — Silêncio total em erro

**Dado** `DataState` `error`
**Quando** o lede é construído
**Então** ele devolve `null`

### AC-9 — Vazio é dito, não é silêncio

**Dado** `DataState` `empty` (200 sem linhas)
**Quando** o lede é construído
**Então** ele afirma que não houve ocorrência registrada no recorte

*Distinto do AC-7/AC-8: "nenhuma ocorrência" é um achado. "Não sabemos" não é.*

### AC-10 — Divisão por zero não vira variação

**Dado** 0 ocorrências no período anterior e 40 no período
**Quando** o lede é construído
**Então** ele não faz afirmação de variação percentual

> ⚠️ **Este critério não consegue falhar sozinho.** Com
> `MIN_INCIDENTS_FOR_TREND = 30`, um período anterior de 0 já é silenciado pelo
> piso do AC-3 — o cenário do AC-10 é um subconjunto do cenário do AC-3.
> Descoberto na implementação. O critério e a guarda ficam como defesa em
> profundidade (se algum dia o piso baixar de 1, o AC-10 volta a ser o único a
> segurar a divisão por zero), mas **não conte com ele como cobertura
> independente**.

### AC-11 — O lede acompanha o recorte

**Dado** um lede renderizado e uma mudança de filtro que altera as contagens
**Quando** os dados novos chegam
**Então** o texto do lede reflete o recorte novo

*O que o torna instrumento e não gráfico estático.*

## Notas

- `DataState` já existe e já classifica `loading | stale | error | empty | ready`
  (`lib/data/dataState.ts`, portado com testes). O lede é **consumidor** dele —
  não reclassifica nada.
- `percentChange` e `previousPeriodParams` já existem em `lib/data/filters.ts`.
  Reusar, não reimplementar.
- Números vêm do dataset inteiro (`/stats/`, `/by-neighborhood/`), **nunca** do
  fetch capado — um lede sobre 2.000 linhas de um período maior mentiria.
