# Tarefas — Seletor de período

- [x] `lib/data/dateRange.ts`: parse `dd/mm/aaaa` local (sem deslocamento de fuso)
- [x] Clamp de piso (2020-01-01) e teto (hoje) (AC-3, AC-4)
- [x] Normalizar início > fim (AC-5)
- [x] Tabela de presets `{ label, resolve(hoje) }` (AC-6)
- [x] `dateRange.test.ts` — AC-1…AC-6, nome do teste começando com o id;
      AC-6 itera a tabela
- [x] `Calendar.svelte` — grade do mês, seletor de mês/ano via Melt listbox (AC-7)
- [x] `DateRange.svelte` — input mascarado (reformatar em blur, não a cada tecla)
- [x] Sinalizar entrada inválida sem alterar o período (AC-2)
- [x] Formatação PT-BR (AC-8)
- [x] Teclado: abrir, escolher, fechar, foco sempre visível (AC-9)
- [x] Figuras em mono tabular; campo não muda de largura ao digitar
- [ ] Conferir persistência via URL (AC-10, junto de `00-shell`) — depende do
      shell, que é de outra frente; o widget é controlado (`value` + `onChange`)
      e não guarda estado próprio, então nada aqui bloqueia
- [x] `npm run test` verde; `npm run check` limpo
- [x] Verify pass; `not-tested` com motivo em AC-7, AC-9, AC-10

## Verify

`npm test` → 203 testes verdes (49 deste spec).
`npm run check` → 0 erro e 0 aviso nos arquivos deste spec.

| Critério | Prova |
|---|---|
| AC-1 | `src/lib/data/dateRange.test.ts:43,49,58,66` |
| AC-2 | `src/lib/data/dateRange.test.ts:73,80,85,91,99,110` |
| AC-3 | `src/lib/data/dateRange.test.ts:120,124,130,140,148` |
| AC-4 | `src/lib/data/dateRange.test.ts:156,162,166,174` |
| AC-5 | `src/lib/data/dateRange.test.ts:184,190,198,207` |
| AC-6 | `src/lib/data/dateRange.test.ts:231,235,245,255,267` (3 blocos `it.each` sobre `PRESETS`) |
| AC-7 | **not-tested** |
| AC-8 | `src/lib/data/dateRange.test.ts:276,282,291,298` |
| AC-9 | **not-tested** |
| AC-10 | **not-tested** |

### Por que não testado

- **AC-7 — navegação por mês/ano.** O critério é sobre a *interação* com a
  listbox do Melt (abrir, escolher, a grade pular para o mês). A parte pura que
  dá suporte a ele — `yearOptions`, `monthGrid` para qualquer (ano, mês) — está
  coberta em AC-3/AC-4; o que falta exige DOM e o runner deste repo é `node`
  (`vite.config.ts`), sem jsdom. Verificação manual.
- **AC-9 — operável por teclado.** Foco, ordem de tabulação e visibilidade do
  anel só existem em navegador real. O que dá para afirmar por leitura: a grade
  usa tabindex itinerante (uma célula focável, setas movem e viram o mês),
  `Esc`/clique fora fecham pelo Melt, e o foco volta ao gatilho ao fechar.
  Verificação manual.
- **AC-10 — período sobrevive ao reload.** É integração com a URL, propriedade
  do `00-shell` (AC-2/AC-4 de lá). Este widget é controlado e não persiste nada
  por conta própria — não há o que testar aqui isoladamente.

### Fora de lane (não alterado)

- `docs/roadmap.md` e `docs/decisions.md` não foram tocados: o spec entregue
  não mudou nenhuma decisão nem token. Se o roadmap tiver um item para este
  spec, ele precisa ser marcado por quem é dono do arquivo.
- `src/lib/query/occurrences.test.ts` acusa 4 erros de tipo no `npm run check`
  (`createQuery` do `@tanstack/svelte-query`), pré-existentes e de outra frente.
