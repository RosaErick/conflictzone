# Tarefas — O lede computado

- [x] `lib/data/lede.ts`: tipo `Lede`, constantes de piso exportadas
- [x] `buildLede()` — magnitude (AC-1)
- [x] Variação + piso de volume + sem-período-anterior + divisão por zero
      (AC-2, AC-3, AC-4, AC-10)
- [x] Concentração + pisos de share e contagem (AC-5, AC-6)
- [x] Curto-circuito por `DataState`: `stale`/`error` → `null`; `empty` → flag
      (AC-7, AC-8, AC-9)
- [x] `lib/data/lede.test.ts` — um teste por critério, nome começando com o id
      (`test('AC-3: cala a variação abaixo do piso de volume', …)`)
- [x] `components/Lede.svelte` — partes → tipografia; `null` não renderiza nada
- [x] Singular/plural PT-BR nos casos de borda (1 ocorrência, 1 bairro)
- [ ] Ligar ao recorte corrente e conferir que segue o filtro (AC-11)
- [x] `npm run test` verde; `npm run check` limpo
- [x] Verify pass: todo AC tem teste que **rodou e passou** e que **afirma** o
      comportamento (não só o id no nome)

## Estado da verificação

`npm run test` → 93 testes, 10 arquivos, verde (17 em `lede.test.ts`).
`npm run check` → 635 arquivos, 0 erros, 0 warnings.

| AC | Prova |
|---|---|
| AC-1 | `lede.test.ts` — magnitude + rótulo do período (3 testes) |
| AC-2 | variação `acima`, variação `abaixo`, e o caso que arredonda para 0% |
| AC-3 | 9→8 se cala; fronteira exata do `MIN_INCIDENTS_FOR_TREND` |
| AC-4 | recorte sem `finaldate` → magnitude de pé, variação nula |
| AC-5 | topo nomeado; piso de contagem; bairro sem nome ignorado |
| AC-6 | topo com 3% do total → concentração nula |
| AC-7 | `state: 'stale'` → `null` |
| AC-8 | `state: 'error'` → `null` |
| AC-9 | `state: 'empty'` → `empty: true`, contagem 0, cláusulas nulas |
| AC-10 | anterior 0, corrente 40 → variação nula |
| AC-11 | **não testado** — ver abaixo |

**AC-11 não é testado.** É integração: exige a query (`lib/query/*`), a rota e o
ciclo de reatividade — nada disso é observável em `buildLede`, que é pura e não
sabe o que é um filtro. `buildLede` recebe o recorte por parâmetro, então
"acompanhar o recorte" é propriedade de quem o chama. Fica para a task de ligar
o lede ao casco (`00-shell`), como verificação manual ou teste de componente com
jsdom — que hoje o repo não configura.

## Decisões tomadas na implementação (não estavam na spec)

- **`loading` → `null`.** A spec só fixa `stale`/`error`. Enquanto carrega não
  há recorte resolvido para afirmar; mesmo tratamento, mesma razão editorial.
- **`ready` com `totalIncidents: 0` → mesmo retorno do AC-9.** Zero é zero,
  independente de qual sinal chegou primeiro.
- **Variação que arredonda para 0% se cala.** O tipo só admite `acima`/`abaixo`;
  "0% acima" não é direção, e inventar "estável" seria afirmar estabilidade a
  partir de arredondamento.
- **`variation.percent` é não negativo** — o sinal vive em `direction`, para o
  componente não escrever "-8% abaixo".
- **`share` é fração** (0.0607), não porcentagem: casa com `MIN_TOP_SHARE` e
  deixa o arredondamento para a camada de apresentação.
- **Bairro sem nome é ignorado** ao escolher o topo. Não dá para nomear um lugar
  que a API devolveu sem nome.
- **`periodLabel` é derivado dos params dentro de `lede.ts`**, com `now`
  injetável. "Últimos N dias" só é dito quando o recorte termina hoje; senão o
  rótulo dá as datas. O tipo `Lede` do plano exige o rótulo e a spec não diz de
  onde ele vem.
- **O componente diz "do período anterior"**, não "dos 30 dias anteriores" como
  no exemplo da spec: o tipo `Lede` fixado no plano não carrega a duração do
  período de comparação.
