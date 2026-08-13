# Spec — O casco

## O quê

A estrutura que sustenta tudo: ordem vertical em camadas, tema, rotas, e a URL
como estado compartilhável.

## Por quê

O casco **é** o argumento (ADR-001). No frontend anterior a ordem vertical era
acidental — filtros, 4 cards, mapa, tendência, bairros, heatmap, ranking, tabela,
todos com `mb-8` e largura cheia, peso visual idêntico, nada primário. Aqui a
descida pela página é a progressão morador → jornalista → analista.

## Ordem vertical

```
cabeçalho          marca + escopo declarado ("Rio de Janeiro") + tema
─────────────────────────────────────────────────────────────────────
LEDE               a frase computada (spec 01)          ← morador
MAPA               o visual principal (spec 02)         ← morador
─────────────────────────────────────────────────────────────────────
controles          período + filtros, aqui e não no topo
figuras            tendência, concentração, hora×dia    ← jornalista
─────────────────────────────────────────────────────────────────────
proveniência       fonte, frescor, metodologia, /dados  ← analista
```

**Filtros saem da posição 1.** Abrir com controles é convenção de console; peça
explicativa abre com um achado e revela controle depois.

**Tabela sai da superfície principal** para `/dados` (ADR-010).

## Rotas

| Rota | O quê |
|---|---|
| `/` | O instrumento |
| `/dados` | Tabela paginada, ordenável, export — camada 3 |
| `/sobre` | Metodologia, escopo, limites do dado. **Prerenderizada** |
| `/*` | 404 |

## Fora de escopo

Conteúdo das figuras (specs próprias) · lede (spec 01) · mapa (spec 02).

## Critérios de aceite

Seams: rotas do SvelteKit; `lib/data/filters.ts` (puro, já portado) para
serialização de filtro.

### AC-1 — O achado vem antes do controle

**Dado** um carregamento de `/`
**Quando** a página renderiza
**Então** lede e mapa aparecem acima dos controles de filtro na ordem do documento

### AC-2 — Filtro vai para a URL

**Dado** uma mudança de filtro
**Quando** ela é aplicada
**Então** a query string reflete o filtro novo

### AC-3 — Mudar filtro não empilha histórico

**Dado** cinco mudanças de filtro seguidas
**Quando** o usuário aciona voltar uma vez
**Então** ele sai da página, e não percorre as cinco

### AC-4 — URL hidrata o estado

**Dado** uma URL com filtros
**Quando** ela é aberta a frio
**Então** o recorte mostrado é o daquela URL

### AC-5 — Mudar filtro não rouba foco nem posição

**Dado** um controle de filtro em foco e a página rolada
**Quando** o filtro muda
**Então** o foco permanece no controle e a posição de scroll não salta

*Isto é o ADR-002 sendo cobrado: foi o motivo de escolher SvelteKit.*

### AC-6 — Data inválida na URL não quebra a página

**Dado** uma query string com data malformada ou anterior ao piso do dataset
**Quando** a página hidrata
**Então** ela cai no período padrão e renderiza

### AC-7 — Tema persiste

**Dado** um tema escolhido no toggle
**Quando** a página recarrega
**Então** o tema escolhido é o aplicado

### AC-8 — Tema não pisca

**Dado** um leitor com tema escuro salvo
**Quando** a página carrega a frio
**Então** nenhum quadro é pintado com o tema claro antes do escuro

### AC-9 — Escolha explícita vence o sistema

**Dado** um sistema em claro e o tema escuro escolhido no toggle
**Quando** a página carrega
**Então** o escuro é aplicado

### AC-10 — `/sobre` é HTML de verdade

**Dado** um build de produção
**Quando** `/sobre` é servida
**Então** o conteúdo está no HTML, sem depender de JS para aparecer

### AC-11 — Rota desconhecida funciona em host estático

**Dado** um host estático e um acesso direto a uma rota qualquer
**Quando** a rota não é prerenderizada
**Então** o app carrega e roteia no cliente

### AC-12 — Escopo é declarado, não desabilitado

**Dado** qualquer página
**Quando** o cabeçalho renderiza
**Então** "Rio de Janeiro" aparece como escopo afirmado, e não há controle
desabilitado sugerindo feature inacabada

*ADR-008 — o botão cinza de região do app anterior lia como bug.*

### AC-13 — Proveniência é visível sem interação

**Dado** um carregamento de `/`
**Quando** a página renderiza
**Então** fonte do dado e frescor aparecem sem precisar de clique

### AC-14 — `load` não busca dado de API

**Dado** o código-fonte das rotas
**Quando** ele é revisado
**Então** nenhum `load()` chama a API

*Regra dura do `CLAUDE.md`. `not-tested` — é revisão, não teste.*

## Notas

- `filtersToSearchParams` / `filtersFromSearchParams` já existem e já são
  testados (`lib/data/filters.ts`). AC-2, AC-4 e AC-6 se apoiam neles.
- `goto(url, { replaceState: true, keepFocus: true, noScroll: true })` cobre
  AC-3 e AC-5.
- Script de tema inline no `app.html` cobre AC-8; já está escrito.
