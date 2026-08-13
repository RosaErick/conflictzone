# Plano — Seletor de período

## Abordagem

Separar **regra de data** de **widget**. Toda validação (parse, piso, teto,
ordem, presets) é pura em `lib/data/dateRange.ts`; o componente só liga isso a
input e calendário.

Assim AC-1 a AC-6 são testáveis sem DOM, e sobra só a interação para verificação
manual.

```
lib/data/dateRange.ts     parse, clamp, presets, ordem     ← AC-1…AC-6, puro
      │
DateRange.svelte          input mascarado + popover
      ├── Melt popover    posicionamento, dispensa, foco preso
      └── Melt listbox    mês / ano                        ← AC-7
```

## Por que não `<input type="date">`

Rung 4 da escada (feature nativa antes de lib) é a escolha certa por padrão — e
aqui ela falha por motivo concreto, não por gosto: o widget nativo não deixa
controlar máscara, o formato varia por navegador e locale, e o piso/teto do
dataset (AC-3, AC-4) não dá para expressar com a clareza que este app precisa.

Fica registrado para não ser re-litigado. **Gatilho de reversão:** se a máscara à
mão virar fonte de bug de borda, `type="date"` com validação por fora é o
fallback.

## Arquivos

| Arquivo | O quê |
|---|---|
| `src/lib/data/dateRange.ts` | parse, clamp, presets, ordem — puro |
| `src/lib/data/dateRange.test.ts` | AC-1 … AC-6 |
| `src/lib/components/DateRange.svelte` | input + popover |
| `src/lib/components/Calendar.svelte` | grade do mês, seletor de mês/ano |

Reusar `getDefaultDateRange` e `MIN_DATE` de `lib/data/filters.ts` — já
portados e testados. Não reimplementar.

## Presets

Tabela de dados, não `if`s: cada preset é `{ label, resolve(hoje) }`. AC-6 itera
a tabela, então preset novo ganha cobertura ao ser adicionado.

## Riscos

| Risco | Mitigação |
|---|---|
| Máscara brigando com o cursor ao editar o meio do campo | Só reformatar em `blur` e em entrada completa, nunca a cada tecla no meio |
| Fuso deslocando a data em um dia | Datas do dataset são locais; parsear como local, nunca `new Date(string)` com ISO+Z. `lib/data/heatmap.ts` já resolveu isso — seguir o mesmo caminho |
| Foco preso ou perdido no popover | Melt cuida; AC-9 verifica |
| Widget bonito e regra frouxa | Regra é pura e testada primeiro; o componente vem depois |

## Verificação

AC-1 a AC-6 e AC-8 são unitários puros. AC-7, AC-9, AC-10 são manuais (interação
e integração com a URL) — marcar `not-tested` com motivo.
