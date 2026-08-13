# Tarefas — A tabela de ocorrências

- [x] `lib/data/table.ts`: `SORTABLE_COLUMNS` (allowlist do backend) e
      `PAGE_SIZES` (10/20/50/100) — AC-2, AC-9
- [x] Reducer puro: `applyPage`, `applyPageSize` (reseta página — AC-3),
      `applySort` (cicla por coluna e reseta página — AC-4…AC-8)
- [x] `sortToOrdering` / `ariaSort` — AC-6, AC-10
- [x] `tableQueryParams(base, state)` preservando os filtros — AC-1, AC-14
- [x] `visibleRows` sobre `filterByTimeOfDay` (reuso) e `canExport` — AC-15…AC-17
- [x] `resolveTableState` com erro acima de dado em cache — AC-18, AC-19
- [x] `lib/data/table.test.ts`, nome do teste começando pelo id do critério
- [x] `lib/query/table.ts`: `createTableQuery` com `keepPreviousData` — AC-20
- [x] `table/Table.svelte`: `<table>` semântica, `<th scope="col">` com
      `aria-sort`, `<button>` no cabeçalho — AC-11, AC-21
- [x] Paginador com `pageRange` (reuso) + `<select>` de tamanho de página
- [x] Estados: carregando (esqueleto com a altura da página), vazio, erro,
      desatualizado — AC-18, AC-19, AC-20
- [x] `table/DetailModal.svelte`: `<dialog>` nativo, `showModal()` — AC-12, AC-13
- [x] `table/ExportMenu.svelte`: `<details>` + `exportToCSV`/`exportToJSON`
      (reuso) sobre as linhas visíveis — AC-16, AC-17
- [x] `routes/dados/+page.svelte`: filtros da URL + estado + query, com
      `visibleRows` calculado uma vez e compartilhado
- [x] Aviso honesto quando o horário esconde linhas da página — AC-15
- [x] `npm test` verde; `npm run check` com 0 erro na faixa deste spec
- [x] Verify: prova por critério, `not-tested` com motivo
- [ ] `docs/roadmap.md`: marcar `specs/05-dados/` na tabela de specs — **fora da
      faixa desta frente**, precisa de quem é dono do arquivo

## Verify

`npx vitest run src/lib/data/table.test.ts` → **28 testes verdes**.
`npm test` → 235 verdes, 2 falhas em `src/lib/components/map/layers.test.ts`
(rampa de gravidade), de outra frente em voo — nenhum arquivo deste spec.
`npm run check` → **0 erro**; os 2 avisos são de `figures/FigureState.svelte`,
também de outra frente.

| Critério | Prova |
|---|---|
| AC-1 | `src/lib/data/table.test.ts:51` |
| AC-2 | `src/lib/data/table.test.ts:58` (`it.each` sobre `PAGE_SIZES`), `:64` |
| AC-3 | `src/lib/data/table.test.ts:68,75` |
| AC-4 | `src/lib/data/table.test.ts:83` |
| AC-5 | `src/lib/data/table.test.ts:89` |
| AC-6 | `src/lib/data/table.test.ts:95,105` |
| AC-7 | `src/lib/data/table.test.ts:109` |
| AC-8 | `src/lib/data/table.test.ts:115,119` |
| AC-9 | `src/lib/data/table.test.ts:125` |
| AC-10 | `src/lib/data/table.test.ts:134,139` |
| AC-11 | **not-tested** — verificado no navegador |
| AC-12 | **not-tested** — verificado no navegador |
| AC-13 | **not-tested** — verificado no navegador |
| AC-14 | `src/lib/data/table.test.ts:146` |
| AC-15 | `src/lib/data/table.test.ts:164,173` |
| AC-16 | `src/lib/data/table.test.ts:181` |
| AC-17 | `src/lib/data/table.test.ts:194,198` |
| AC-18 | `src/lib/data/table.test.ts:204,216` |
| AC-19 | `src/lib/data/table.test.ts:222,226` |
| AC-20 | **not-tested** — verificado no navegador |
| AC-21 | **not-tested** — CSS |

### Por que não testado

O runner deste repo é `node` sem jsdom (`vite.config.ts`), então nada que só
existe em DOM tem teste automatizado. O que dá para afirmar por leitura e o que
foi verificado no navegador (Chromium headless contra a VM real, `/dados`):

- **AC-11 — cabeçalho é botão.** `<button>` dentro de `<th scope="col">`, com o
  `aria-sort` no `<th>`. A parte pura — o valor de `aria-sort` — é AC-10 e tem
  teste. Conferido no navegador: os quatro `<th>` expõem `aria-sort`, e clicar
  em "Vítimas" leva o cabeçalho para `descending` e emite
  `?…&ordering=-fatalities`.
- **AC-12 / AC-13 — diálogo.** `<dialog>` + `showModal()`. Conferido no
  navegador: o botão "Detalhe" abre (`dialog.open === true`) e `Esc` fecha
  (`dialog.open === false`), sem uma linha de JS para o Esc.
- **AC-20 — altura estável.** É config de query (`keepPreviousData`) mais
  layout. Conferido no navegador: trocar de página e trocar o tamanho de página
  emitem `page=2` / `take=100` sem a tabela sumir da tela.
- **AC-21 — figuras tabulares.** `app.css` já aplica `tabular-nums` a
  `table td, table th`; o que este spec faz é usar `<table>` de verdade. É CSS,
  não comportamento.

### Verificado no navegador (não é teste, é conferência)

Contra a VM real, recorte padrão: 30 ocorrências, 2 páginas, 20 linhas na
página 1. `/dados?time=night` mostra 9 linhas e o aviso *"11 linhas desta página
estão fora do horário selecionado"* — que é o AC-15 acontecendo à vista.
Zero erro de console. Tema escuro confere: os tokens base viram sozinhos, sem
nenhuma variante `dark:` neste spec.

### Fora de faixa (não alterado)

- `docs/roadmap.md` — a tabela de specs precisa da linha do `05-dados`, e o
  ledger já tem a entrada do filtro de horário client-side (nada a acrescentar).
- `src/lib/components/map/layers.test.ts` falha (2 testes) e
  `figures/FigureState.svelte` avisa (2) por trabalho de outra frente em voo.
