# Plano — A tabela de ocorrências

## Abordagem

Mesma divisão que pagou em `03-datepicker`: **regra pura primeiro, widget
depois**. Tudo que decide *o que é pedido ao servidor* — página, tamanho, ciclo
de ordenação, merge com os filtros — mora em `lib/data/table.ts`, sem import de
framework. O componente só liga clique a essas funções.

Isso é o que torna AC-1…AC-10 e AC-14…AC-19 testáveis num runner `node`, sem
jsdom, que é a restrição real deste repo (`vite.config.ts` → `environment:
'node'`).

```
lib/data/table.ts        estado + params + linhas visíveis + estado do dado
      │                    ← AC-1…AC-10, AC-14…AC-19 (puro)
lib/query/table.ts       createTableQuery — keepPreviousData   ← AC-20
      │
routes/dados/+page.svelte   liga filtros (URL) ↔ estado da tabela ↔ query
      ├── table/Table.svelte        <table> semântica, <th> com aria-sort
      ├── table/DetailModal.svelte  <dialog> nativo               ← AC-12/13
      └── table/ExportMenu.svelte   <details> + exportToCSV/JSON  ← AC-16/17
```

## O estado da tabela é um reducer, não três `$state` soltos

`{ page, take, sort }` num objeto só, com transições puras:

| Transição | Efeito |
|---|---|
| `applyPage(s, n)` | só a página |
| `applyPageSize(s, take)` | tamanho **e** página 1 (AC-3) |
| `applySort(s, campo)` | cicla o campo **e** página 1 (AC-8) |

O reset de página é o ponto: com três runes separadas ele vira uma linha que
alguém esquece de escrever numa das duas mudanças. Sendo transição, esquecer é
impossível — e é o que AC-3 e AC-8 falsificam.

Ciclo por coluna (AC-4…AC-7):

```
nenhum ──clique──▶ -campo ──clique──▶ campo ──clique──▶ nenhum
      outra coluna ──▶ -outraColuna   (sempre recomeça em decrescente)
```

## Primitivos nativos (ADR-006)

| Precisa | Usa | Por quê |
|---|---|---|
| Tabela | `<table>/<thead>/<th scope="col">` | semântica de leitor de tela de graça, e o `tabular-nums` do `app.css` já mira `table td, table th` (AC-21) |
| Cabeçalho clicável | `<button>` dentro do `<th>`, `aria-sort` no `<th>` | foco e teclado de graça (AC-11); `aria-sort` pertence ao `<th>`, não ao botão |
| Modal | `<dialog>` + `showModal()` | Esc, `::backdrop`, foco preso e inerte por trás — tudo nativo (AC-13) |
| Tamanho de página | `<select>` nativo | mesmo caminho já usado em `Filters.svelte` |
| Menu de export | `<details>/<summary>` | mesmo caminho do multi-select de tipos |

**Melt UI não entra em nada disso.** Nenhum dos cinco tem buraco nativo.

## Nada de calcular no cliente o que o servidor ordena

A tentação óbvia — ordenar `incidents` com `.sort()` — ordena a *página*. É a
diferença entre "as ocorrências com mais vítimas do período" e "as com mais
vítimas entre estas 20". Só `visibleRows` (horário) toca a lista no cliente, e
esse é atalho declarado, com a consequência dita na interface (AC-15).

## Arquivos

| Arquivo | O quê |
|---|---|
| `src/lib/data/table.ts` | colunas, tamanhos, reducer, params, linhas visíveis, estado |
| `src/lib/data/table.test.ts` | AC-1…AC-10, AC-14…AC-19 |
| `src/lib/query/table.ts` | `createTableQuery` com `keepPreviousData` |
| `src/lib/components/table/Table.svelte` | `<table>`, cabeçalhos, paginador, estados |
| `src/lib/components/table/DetailModal.svelte` | `<dialog>` de detalhe |
| `src/lib/components/table/ExportMenu.svelte` | `<details>` + export CSV/JSON |
| `src/routes/dados/+page.svelte` | fiação: filtros da URL + estado + query |

Reusados sem tocar: `filters.ts` (`exportToCSV`, `exportToJSON`,
`filterByTimeOfDay`, `filtersToApiParams`), `pageRange.ts`, `dataState.ts`,
`transformers.ts`, `ui-types.ts`.

## Editorial (ADR-003)

Sem card. A tabela é fio de 1px entre linhas (`border-rule`) e espaço branco.
Cabeçalho separado por `border-rule-strong`. O acento (`--color-accent`) aparece
em **um** lugar: a coluna ordenada corrente e o foco — que é o mesmo trabalho.
Vítimas em `font-mono` tabular. Zero sombra, zero blur, raio máximo 3px.

Tokens base (`text-ink`, `bg-surface`, `border-rule`) — o tema escuro redefine
essas mesmas variáveis, então **nenhuma variante `dark:` é escrita aqui**.

## Riscos

| Risco | Mitigação |
|---|---|
| Export discordando da tela (AC-16) | `visibleRows` é calculado uma vez no `+page.svelte` e passado para os dois; não há segundo caminho |
| Backend de produção ignorar `ordering` (roadmap) | Fora do controle deste repo. O critério é sobre a requisição emitida; a UI não mente sobre ter ordenado porque o estado dela é o que ela pediu |
| Filtro de horário fazer a contagem "não bater" | Dito na interface, não escondido: o rodapé anuncia quantas linhas o horário escondeu |
| `<dialog>` com conteúdo nulo | O modal só é montado com uma ocorrência selecionada; `showModal()` num `<dialog>` já aberto lança |
| Erro com `keepPreviousData` mostrando linha velha como atual | `resolveTableState` põe `error` acima de `hasData` (AC-18) |
| Página fora da faixa após o recorte encolher | AC-3/AC-8 cobrem as trocas; mudança de filtro reseta a página no `+page.svelte` pelo mesmo caminho |

## Verificação

Puros e testados: AC-1…AC-10, AC-14…AC-19.
Manuais (interação/DOM/CSS, runner é `node`): AC-11, AC-12, AC-13, AC-20, AC-21.
