# Documentação — Conflict Zone (Svelte)

Frontend novo, em Svelte. Substitui o React em `../fogo-cruzado-insights-main`,
que está **congelado**.

## Comece por aqui

| Doc | O quê |
|---|---|
| [`../CLAUDE.md`](../CLAUDE.md) | Regras de trabalho neste repo. Leia antes de tudo. |
| [`decisions.md`](decisions.md) | As 18 ADRs que definem o projeto — de onde veio cada escolha e o que foi rejeitado |
| [`design-system.md`](design-system.md) | Tokens, paleta validada, tipografia |
| [`roadmap.md`](roadmap.md) | O que existe, o que foi cortado, e o ledger de atalhos |
| [`deploy.md`](deploy.md) | Publicar no GitHub Pages — e o bloqueador de HTTPS que ainda impede |
| [`specs/`](specs/) | Specs SDD com critérios de aceite numerados |

## Specs

| Spec | Estado |
|---|---|
| [`specs/00-shell/`](specs/00-shell/) | O casco: layout, tema, rotas, URL como estado |
| [`specs/01-lede/`](specs/01-lede/) | A frase computada — o que torna isto explicativo |
| [`specs/02-map/`](specs/02-map/) | Mapa: paridade + coroplético + a densidade que nunca funcionou |
| [`specs/03-datepicker/`](specs/03-datepicker/) | Seletor de período, paridade integral |

## Contrato da API

**Não duplicado aqui.** O contrato e as armadilhas continuam corretos em
`../fogo-cruzado-insights-main/docs/api-integration.md` — os tipos em
`src/lib/data/api-types.ts` foram portados de lá sem alteração. Escreva
`api-integration.md` neste repo quando o consumo divergir do descrito lá.

Teto conhecido, que restringe features (medido dos tipos de query):

- **Nenhum endpoint aceita `neighborhood`.** Só `city`, `type`, datas, `bbox`,
  `policePresent`, `victimStatus`.
- **`/stats/` e `/timeseries/` não aceitam `bbox`.** Logo "estatística da área
  visível" e "série de um bairro" são cálculo client-side sobre o fetch capado
  (`take=2000`) — com o teto que isso implica. Ver `roadmap.md`.
- `ApiOccurrence.weight` existe no contrato e não é usado por ninguém.

## Doc que ainda não existe

`overview.md`, `architecture.md`, `map.md` e `api-integration.md` serão escritos
quando houver código que eles descrevam. Doc que descreve código inexistente é
ficção — e o repo anterior mostrou como isso envelhece.
