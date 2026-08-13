# Plano — O casco

## Abordagem

`+layout.svelte` é fino: tema, cabeçalho, rodapé, provider do svelte-query.
A ordem vertical vive em `+page.svelte` e é **literalmente** a ordem do
documento — sem ordenação por CSS, para que a leitura do arquivo seja a leitura
da página.

## URL como estado

Uma direção só, para não haver laço URL→estado→URL:

```
URL  ──hidrata──▶  estado do filtro  ──goto(replaceState)──▶  URL
```

Escrever só quando a string serializada muda de fato — o React já fazia essa
guarda e ela continua necessária.

```ts
goto(`?${params}`, { replaceState: true, keepFocus: true, noScroll: true });
```

As três opções são AC-3 e AC-5. `replaceState` evita empilhar histórico;
`keepFocus` impede o foco de voltar ao body ao mexer num select; `noScroll`
impede o salto para o topo.

## Tema

Atributo `data-theme` em `<html>`, escrito por script inline no `app.html` antes
do primeiro paint (AC-8) — já escrito. O toggle escreve `localStorage` e o
atributo. Nunca só `prefers-color-scheme`: o toggle tem que vencer nos dois
sentidos (AC-9).

## Rotas

```
src/routes/
  +layout.svelte     tema, cabeçalho, rodapé, QueryClient
  +layout.ts         ssr = false (SPA)
  +page.svelte       o instrumento — ordem vertical
  sobre/+page.svelte
  sobre/+page.ts     prerender = true            ← AC-10
  dados/+page.svelte tabela (camada 3)
  +error.svelte
```

`adapter-static` com `fallback: 'index.html'` cobre AC-11 — já configurado.

## Arquivos

| Arquivo | O quê |
|---|---|
| `src/routes/+layout.svelte` | casco, provider, tema |
| `src/routes/+page.svelte` | ordem vertical |
| `src/lib/components/Header.svelte` | marca, escopo declarado, toggle |
| `src/lib/components/Provenance.svelte` | fonte + frescor (AC-13) |
| `src/lib/state/filters.svelte.ts` | estado de filtro ↔ URL |
| `src/lib/query/client.ts` | QueryClient, política de retry |

## Política de retry

Portar a do React, que foi ganha com dor: **sem retry** para 4xx e 503, **1
retry** para transitório. O 503 é obsolescência de dado — cai direto no estado
`stale` em vez de três tentativas lentas. `lib/data/dataState.ts` já traz
`shouldRetryQuery`, portado com testes.

## Riscos

| Risco | Mitigação |
|---|---|
| Laço URL↔estado | Escrita unidirecional + guarda de string igual |
| `load` virar caminho de fetch por conveniência | AC-14 + regra no `CLAUDE.md`; revisão pega |
| Controles migrarem de volta para o topo "porque é mais fácil de achar" | AC-1 falha |
| Filtro sem cara de clicável por serem nativos | Estados de foco/hover explícitos; nativo não quer dizer sem estilo |
| Prerender de `/sobre` brigar com `ssr = false` global | `sobre/+page.ts` sobrescreve; verificar a saída do build, não presumir |

## Verificação

AC-2, AC-4 e AC-6 são testáveis puro sobre `filters.ts` (já portado).
AC-1, AC-12, AC-13 são leitura de estrutura. AC-5, AC-8, AC-10, AC-11 são
verificação manual no build de produção — marcar `not-tested` com motivo.
