# Tarefas — Seletor de período

- [ ] `lib/data/dateRange.ts`: parse `dd/mm/aaaa` local (sem deslocamento de fuso)
- [ ] Clamp de piso (2020-01-01) e teto (hoje) (AC-3, AC-4)
- [ ] Normalizar início > fim (AC-5)
- [ ] Tabela de presets `{ label, resolve(hoje) }` (AC-6)
- [ ] `dateRange.test.ts` — AC-1…AC-6, nome do teste começando com o id;
      AC-6 itera a tabela
- [ ] `Calendar.svelte` — grade do mês, seletor de mês/ano via Melt listbox (AC-7)
- [ ] `DateRange.svelte` — input mascarado (reformatar em blur, não a cada tecla)
- [ ] Sinalizar entrada inválida sem alterar o período (AC-2)
- [ ] Formatação PT-BR (AC-8)
- [ ] Teclado: abrir, escolher, fechar, foco sempre visível (AC-9)
- [ ] Figuras em mono tabular; campo não muda de largura ao digitar
- [ ] Conferir persistência via URL (AC-10, junto de `00-shell`)
- [ ] `npm run test` verde; `npm run check` limpo
- [ ] Verify pass; `not-tested` com motivo em AC-7, AC-9, AC-10
