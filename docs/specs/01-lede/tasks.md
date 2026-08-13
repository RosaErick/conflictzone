# Tarefas — O lede computado

- [ ] `lib/data/lede.ts`: tipo `Lede`, constantes de piso exportadas
- [ ] `buildLede()` — magnitude (AC-1)
- [ ] Variação + piso de volume + sem-período-anterior + divisão por zero
      (AC-2, AC-3, AC-4, AC-10)
- [ ] Concentração + pisos de share e contagem (AC-5, AC-6)
- [ ] Curto-circuito por `DataState`: `stale`/`error` → `null`; `empty` → flag
      (AC-7, AC-8, AC-9)
- [ ] `lib/data/lede.test.ts` — um teste por critério, nome começando com o id
      (`test('AC-3: cala a variação abaixo do piso de volume', …)`)
- [ ] `components/Lede.svelte` — partes → tipografia; `null` não renderiza nada
- [ ] Singular/plural PT-BR nos casos de borda (1 ocorrência, 1 bairro)
- [ ] Ligar ao recorte corrente e conferir que segue o filtro (AC-11)
- [ ] `npm run test` verde; `npm run check` limpo
- [ ] Verify pass: todo AC tem teste que **rodou e passou** e que **afirma** o
      comportamento (não só o id no nome)
