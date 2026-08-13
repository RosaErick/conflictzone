# CLAUDE.md — instruções para agentes neste repositório

Conflict Zone (Svelte): **instrumento editorial** sobre ocorrências de violência
armada no Rio de Janeiro, servido pela **ConflictZone API** (Django + DRF +
PostGIS). SvelteKit 5 (runes) + Tailwind v4 + MapLibre + Observable Plot +
svelte-query. SPA estática, **read-only**, custo R$0.

Este repo **substitui** o frontend React em `../fogo-cruzado-insights-main`, que
está **congelado**. Aquele repo é referência histórica (contrato da API, decisões,
armadilhas) — não é destino de commits.

## O que este app é (e o que não é)

É um **instrumento explicativo**, não um dashboard. A diferença é operacional,
não estética:

- A página **afirma um achado em texto**, calculado do recorte atual, antes de
  mostrar qualquer gráfico. Os gráficos sustentam a frase; não são a frase.
- A profundidade é **em camadas**: morador (o que houve, onde) → jornalista (o
  número, a variação, a citação) → analista (filtros, tabela, export). Uma
  superfície, três profundidades — nunca três blocos coequais empilhados.
- O mapa é o **primeiro visual**, não o quarto card.

Se uma feature nova não serve uma dessas camadas, ela não entra. "Cabe num card"
não é justificativa — foi exatamente assim que o frontend anterior virou uma
pilha de widgets sem hierarquia.

## Regras que não se negociam

- **SvelteKit é dono de rota e URL. `svelte-query` é dono de dado de API.**
  Nunca busque dado de API num `load()`. Essa é a única fronteira que impede o
  app de ter dois jeitos de buscar a mesma coisa.
- **Read-only / contrato é lei.** O shape vem do backend; `lib/data/api-types.ts`
  espelha o OpenAPI. Agregação pesada é do backend. O cliente formata e visualiza.
- **Sem backend no escopo.** Toda feature tem que caber no que a API já devolve
  hoje. Precisa de endpoint novo → vira issue no repo da API, não um TODO aqui.
- **Custo R$0.** Mapa keyless (OpenFreeMap). Hospedagem estática. Nada pago.
- **Camadas:** `lib/api/config` → `lib/api/client` (único `fetch`) → `lib/api/*`
  (I/O puro) → `lib/query/*` (svelte-query) → componentes → `lib/data`/`lib/viz`
  (puros). Não misture.
- **`lib/data/*` e `lib/viz/*` são puros** — sem import de framework, sem fetch,
  sem DOM. É o que torna eles testáveis sem jsdom e foi o que permitiu portar
  76 testes do repo React sem tocar numa linha de lógica.

## Cor

`lib/viz/colors.ts` é fonte única. Cor segue a **função**, não o gosto:
magnitude → sequencial (uma matiz); identidade → categórico (ordem fixa, nunca
ciclada); estado → status (reservado, nunca vira série).

**Não invente valor de cor.** A paleta foi validada por script (CVD, banda de
lightness, piso de croma, contraste). Trocar um hex sem revalidar quebra a
garantia — o procedimento está em `docs/design-system.md`.

## Spec-Driven (SDD)

Feature de porte médio+ (mais de um arquivo, mais de uma abordagem razoável, ou
muda comportamento visível) começa por `docs/specs/<slug>/`, **antes** do código:

1. `spec.md` — o quê, por quê, e **critérios de aceite numerados** (`AC-1`, …).
   Cada critério é falsificável, tem um comportamento só, e nomeia o seam onde é
   observável. Sem detalhe de implementação.
2. `plan.md` — abordagem, arquivos afetados, decisões, riscos.
3. `tasks.md` — checklist executável.

**O id do critério vai no nome do teste:** `test('AC-3: ...')`. Greppável nos dois
sentidos. **O id nunca muda** — critério superado vira `~~AC-3~~ superseded by
AC-9`, nunca renumerado. Um teste `skip` não é prova.

## Documentação

Atualizar doc faz parte da tarefa que muda comportamento:

- Mudou contrato/endpoint → `docs/api-integration.md`
- Mudou token/tema/cor → `docs/design-system.md`
- Decisão de arquitetura ou trade-off → ADR em `docs/decisions.md`
- Concluiu, cortou ou adiou algo → `docs/roadmap.md`

Doc desatualizado = bug.

## Verificação antes do PR

```
npm run check     # svelte-check (o build NÃO checa tipos)
npm run test      # vitest
npm run build     # adapter-static
```

## Commits

Assunto: `<área>: <o que foi feito>` — imperativo, sem ponto final
(ex.: `mapa: adiciona coroplético por bairro`). Diretos e explícitos: **o quê** e
**onde**; o porquê só quando não for óbvio.

**Nunca vaze** planos internos, nomes de agentes, arquivos locais, `.env.local`.
Sem trailer `Co-Authored-By`.
