# Spec — Seletor de período

## O quê

Paridade integral com o `DateRangePicker` do React, reconstruído sobre
primitivos nativos + Melt UI.

## Por quê

Exigência explícita de paridade. E é o componente com **menor** chance de
substituto pronto: era engenharia real (input digitável com máscara, dropdown de
mês/ano, presets, piso duro do dataset, locale PT-BR) e não existe equivalente
drop-in em nenhuma biblioteca Svelte.

O período é também o controle mais consequente do app — ele define o recorte que
o lede afirma. Um seletor que aceita silenciosamente uma data fora do dataset
produz um lede sobre nada.

## Fora de escopo

Comparação de dois períodos lado a lado (o toggle foi cortado — ADR-010; o lede
sempre afirma a comparação).

## Critérios de aceite

Seam: `lib/data/dateRange.ts` (parse, clamp, presets — puro) e o componente.

### AC-1 — Data digitada é aceita

**Dado** o campo de data
**Quando** o usuário digita uma data completa em `dd/mm/aaaa`
**Então** ela é aceita e vira o limite daquele lado do período

### AC-2 — Data digitada inválida não vira período

**Dado** o campo de data
**Quando** o usuário digita `31/02/2025` ou um texto incompleto
**Então** o período não muda e o campo sinaliza a entrada inválida

### AC-3 — Piso do dataset é duro

**Dado** uma data anterior a 2020-01-01
**Quando** ela é digitada ou escolhida
**Então** ela é rejeitada ou presa ao piso

*O dataset não existe antes disso; permitir é oferecer um recorte vazio como se
fosse um achado.*

### AC-4 — Teto é hoje

**Dado** uma data no futuro
**Quando** ela é digitada ou escolhida
**Então** ela é rejeitada ou presa a hoje

### AC-5 — Início depois do fim é resolvido

**Dado** um início posterior ao fim corrente
**Quando** ele é aplicado
**Então** o intervalo resultante é válido, sem estado invertido

### AC-6 — Presets produzem o intervalo nomeado

**Dado** cada preset (7, 30, 90 dias, este ano, ano passado, desde 2020)
**Quando** ele é escolhido
**Então** o intervalo corresponde ao rótulo, respeitando piso e teto

### AC-7 — Navegação por mês e ano sem passo a passo

**Dado** o calendário aberto
**Quando** o usuário troca mês ou ano pelo seletor
**Então** ele chega ao período sem avançar mês a mês

*Um recorte de 2021 está a 50+ cliques de distância sem isso.*

### AC-8 — Datas em PT-BR

**Dado** qualquer data exibida
**Quando** ela é formatada
**Então** usa `dd/mm/aaaa` e nomes de mês e dia em PT-BR

### AC-9 — Operável por teclado

**Dado** um usuário de teclado
**Quando** ele navega até o controle
**Então** consegue abrir, escolher um período e fechar sem mouse, com foco sempre
visível

### AC-10 — Período sobrevive ao reload

**Dado** um período escolhido
**Quando** a página recarrega
**Então** o mesmo período é aplicado

*Via URL — ver `00-shell` AC-2/AC-4.*

## Notas

- `getDefaultDateRange` e a validação contra `MIN_DATE` já existem em
  `lib/data/filters.ts`, portados com testes.
- Melt UI só para o popover e a listbox de mês/ano. O input é `<input>` nativo
  com máscara; não é `<input type="date">`, que não dá o controle de máscara e
  varia demais entre navegadores.
- Figuras em `IBM Plex Mono` tabular (`design-system.md`) — o campo de data não
  pode mudar de largura enquanto se digita.
