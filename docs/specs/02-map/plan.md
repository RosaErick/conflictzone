# Plano — O mapa

## Abordagem

MapLibre é imperativo; Svelte é reativo. A ponte é um componente que **possui** a
instância e reage a props com efeitos pequenos e nomeados — não um `$effect`
gigante que rerroda tudo.

Este é o arquivo que mais ganha com a troca de framework: o `IncidentMap.tsx`
tinha 624 LOC e 17 chamadas de hook para fazer isso em React (ADR-002). O alvo
aqui é bem menos.

```
Map.svelte            possui a instância, monta/desmonta
 ├── sources/points   GeoJSON de pontos + clustering
 ├── sources/density  células de /occurrences/density/   ← AC-1, AC-2
 ├── sources/hoods    GeoJSON estático de bairros        ← AC-6, AC-7
 ├── Legend.svelte    lê lib/viz/colors.ts               ← AC-5
 └── Popup            componente montado no DOM do popup
```

Lógica pura fica fora do componente, em `lib/map/*`, onde já está e já é testada.

## Ordem — a densidade primeiro

Consertar AC-1/AC-2 **antes** de qualquer coisa nova. Motivo: é a única feature
do app que nunca funcionou, e o coroplético vai consumir a mesma rampa e a mesma
legenda. Construir o coroplético sobre uma densidade quebrada é empilhar em cima
do bug.

O conserto é o gate: a densidade tem que ser pedida **sem** bbox. O que o React
tratava como condição inválida é o caso normal.

## Arquivos

| Arquivo | O quê |
|---|---|
| `src/lib/components/map/Map.svelte` | dona da instância |
| `src/lib/components/map/Legend.svelte` | legenda de cada modo |
| `src/lib/components/map/Popup.svelte` | conteúdo do popup |
| `src/lib/query/density.ts` | svelte-query da densidade — **sem** o gate de bbox |
| `src/lib/map/choropleth.ts` | juntar breakdown a polígono; puro, testável |
| `static/bairros-rio.geojson` | asset (ADR-009) — verificar licença |
| `src/lib/map/map.ts`, `mapPrefs.ts`, `neighborhoods.ts` | **já portados com testes** |

## Coroplético

Junção por nome de bairro entre o GeoJSON e `/occurrences/by-neighborhood/`.
Nome é chave frágil (acento, caixa, "Complexo do Alemão" vs "Alemão"), então a
normalização e a junção vivem numa função pura testada, com AC-7 cobrindo o que
acontece com quem não casar.

**Não silenciar falha de junção.** Bairro do GeoJSON sem correspondência no
breakdown é "sem dado" e tem que ser visível como tal — é diferente de zero.
Registrar a contagem de não-casados durante o desenvolvimento; se for alta, a
normalização está errada.

Carregar o GeoJSON com `import()` dinâmico junto do chunk do mapa (AC-8).

## Riscos

| Risco | Mitigação |
|---|---|
| Junção por nome falha em silêncio e o mapa fica quase vazio | AC-7 + contagem de não-casados durante o dev |
| GeoJSON pesado demais | Simplificar; medir; anotar no ledger; AC-8 mantém fora do bundle inicial |
| Licença do dado de bairro | **Verificar antes de commitar** — não commitar o arquivo antes disso |
| `$effect` recriando a fonte a cada render | Efeitos pequenos e nomeados, um por preocupação; instância criada uma vez |
| Regredir o popup para string HTML | O React já resolvia com componente montado; manter |
| Centroide da busca fica inconsistente com o polígono | Quando o coroplético existir, usar o centroide do polígono e aposentar a média de pontos (ver ledger) |

## Verificação

`npm run test` cobre `lib/map/*` e `choropleth.ts`. AC-1/AC-2 precisam de um
teste no seam da query (a requisição acontece sem bbox?) — não confie em olhar
o mapa, foi assim que o bug sobreviveu.

AC-13 (movimento reduzido) e AC-14 (falha do mapa) são checagem manual — marcar
`not-tested` com o motivo, deliberado e visível.
