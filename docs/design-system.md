# Design system

Tailwind v4 (tokens em `@theme`, `src/app.css`) + primitivos nativos + Melt UI
nos buracos. Sem biblioteca de componentes estilizada — ver `decisions.md`
ADR-006.

## Princípio

**Superfícies são separadas por fio e espaço branco, não por cards flutuantes.**
Não existe `.glass-card`, blur, glow ou sombra neste projeto. Se você está
prestes a adicionar `box-shadow` para separar duas regiões, o que falta é
espaço ou um fio de 1px.

## Tokens de cor

Definidos em `@theme` (`src/app.css`). Tema é atributo explícito em `<html>`
(`data-theme`), aplicado antes do primeiro paint por um script inline no
`app.html` — nunca só por `prefers-color-scheme`, porque o toggle tem que vencer
nos dois sentidos.

| Token | Claro | Escuro | Papel |
|---|---|---|---|
| `surface` | `#fcfcfb` | `#1a1a19` | fundo (branco quente, não cinza-azulado) |
| `surface-sunk` | `#f4f4f1` | `#232320` | região rebaixada |
| `ink` | `#16150f` | `#f7f7f4` | texto principal |
| `ink-muted` | `#57564e` | `#a8a69c` | texto secundário |
| `ink-faint` | `#85837a` | `#75736a` | rótulo de eixo, nota |
| `rule` | `#e0dfd8` | `#33322e` | fio de separação |
| `rule-strong` | `#c4c2b8` | `#4a4842` | fio de ênfase |
| `accent` | `#c2410c` | `#f97316` | **só** seleção corrente + foco |

⚠️ As superfícies **não são decorativas**: foram o chão contra o qual os testes
de contraste rodaram. Trocar uma invalida os resultados abaixo.

## Cor de dado (`lib/viz/colors.ts`)

Cor segue a **função** — ADR-004. O mapa precisa de valor absoluto (o WebGL do
MapLibre não lê CSS var), então o módulo exporta os dois modos e quem desenha
escolhe.

### Marca

A mira (`components/Logo.svelte`, espelhada em `static/favicon.svg`): anel fino
em `currentColor` + ponto central no vermelho de "com mortes". SVG inline, sem
biblioteca de ícones — é um ícone só, e a dependência não se paga (ADR-006).
**Sem gradiente**: a `.gradient-text` do app React é um dos tiques que a ADR-003
removeu. Mudou um dos dois arquivos, muda o outro.

### Ritmo vertical e rótulo de seção

Duas utilidades em `app.css` fazem a hierarquia da página:

- `.section` — fio de 1px no topo + `padding-top: 1.75rem`. É o que separa
  regiões. Não há card, sombra nem blur.
- `.eyebrow` — rótulo em caixa alta pequena (`0.6875rem`, `letter-spacing
  .09em`) na tinta mais fraca. Nomeia a região sem competir com o lede nem com
  os títulos das figuras. **Não é numeração decorativa** — cada rótulo diz o que
  a seção é ("Recorte", "Leituras do período", "Procedência").

O espaçamento entre camadas é `mt-14`/`mt-16`; dentro de uma seção, `mt-3`/`mt-6`.

### Sequencial — magnitude (densidade do mapa, heatmap temporal)

Uma matiz, claro→escuro, **5 degraus discretos**. Discreto de propósito: célula
e legenda leem os mesmos 5 baldes, então a legenda é exata.

```
claro  #fdece0  #f8c4a0  #ef9264  #dc5f34  #a83417
escuro #3a1f13  #6b3520  #a34f2b  #d4703f  #f0a273
```

Monotonicidade em OKLab L verificada — claro `0.953 → 0.494`, escuro
`0.272 → 0.779`, passos regulares.

### Térmica — o campo de calor do mapa

Ciano → âmbar → vermelho, os valores do mapa React.

⚠️ **Exceção deliberada à regra "magnitude = uma matiz só".** Um campo contínuo
não se lê como escala de barras: o olho segue a progressão térmica muito melhor
do que degraus de luminância de uma cor só, que sobre um basemap viram mancha
indistinta. A sequencial continua valendo onde há borda separando a célula do
fundo (grade, coroplético, heatmap temporal).

```
claro  hsl(187,71%,45%)  hsl(45,93%,47%)  hsl(0,84%,60%)
escuro hsl(187,71%,50%)  hsl(45,93%,52%)  hsl(0,84%,63%)
```

### Gravidade — o estado de uma ocorrência

As mesmas três matizes da térmica, e isso é de propósito: o vermelho quer dizer
o mesmo ("mais grave" / "mais denso") nos dois lugares, então o olho aprende a
escala uma vez.

**Agrupamento NÃO usa estas cores.** Agrupamento é magnitude (quantas
ocorrências a bolha junta) e usa a sequencial em degraus bem separados
(`1 · 3 · 4`). Duas armadilhas já pegas aqui:

1. degraus vizinhos (`1 · 2 · 4`) deixam "menos de 5" e "5 a 9" indistinguíveis;
2. usar as matizes térmicas no agrupamento faz "10 ou mais" cair no **mesmo
   vermelho** de "com mortes" — duas leituras diferentes na mesma cor.

### Categórico — identidade (só o gráfico de tendência)

Três slots é o orçamento inteiro. Todo o resto do app (tipos, bairros) é
**série única** e usa `SINGLE`. Slot atribuído pela entidade, **nunca pelo rank**
— um filtro que remove uma série não pode repintar as sobreviventes.

```
claro  #2a78d6  #eb6834  #1baf7a
escuro #3987e5  #d95926  #199e70
```

### Status — estado (reservado)

Nunca vira cor de série. Sempre com ícone + texto, nunca cor sozinha.

```
claro  ok #0f8a5f   stale #b8860b   error #c0392b
escuro ok #199e70   stale #d4a017   error #e05a4a
```

## Validação da paleta (obrigatória)

**Não escolha um hex no olho.** O procedimento:

```bash
node <dataviz>/scripts/validate_palette.js "#2a78d6,#eb6834,#1baf7a" --mode light
node <dataviz>/scripts/validate_palette.js "#3987e5,#d95926,#199e70" --mode dark
```

Resultado atual registrado:

| Modo | Veredito | Pior par adjacente |
|---|---|---|
| claro | passa tudo | CVD ΔE 9.2 · normal ΔE 27.6 |
| escuro | passa tudo | CVD ΔE 9.4 · normal ΔE 26.5 |

Dois resultados que **restringem** mudanças futuras:

1. **O WARN de contraste do slot 3 claro (`#1baf7a`, 2.74:1) não é dispensável.**
   Obriga legenda + rótulo direto em qualquer gráfico que use o slot 3.
2. **Escurecer o slot 3 não resolve.** `#0f8a5f` derruba a separação CVD para
   ΔE 5.2 — falha dura. O valor atual é o ótimo local; a saída é rótulo, não
   outra cor.

Rampa sequencial não é coberta pelo validador categórico — a porta dela é
**monotonicidade de lightness em OKLab**, verificada à parte.

## Tipografia

| Papel | Fonte | Por quê |
|---|---|---|
| Lede, títulos | **Source Serif 4** | serifa dá voz editorial; é o que separa gráfico de imprensa de console |
| UI, rótulo | **IBM Plex Sans** | grotesk com números decentes, sem o default-Inter genérico |
| Figura, tabela | **IBM Plex Mono** | tabular obrigatório |

**Toda figura é tabular** (`font-variant-numeric: tabular-nums`, classe
`.figure` + células de tabela). Um KPI que muda de largura ao passar de 99 para
100 é a assinatura de biblioteca de gráfico deixada no default.

Carregadas por `<link>` no `app.html` com `preconnect` — não por `@import` no
CSS (que é render-blocking e gerava aviso de build no repo anterior).
**Upgrade:** `@fontsource` self-hosted quando o custo do request de terceiro
incomodar.

## Geometria

`--radius-none: 0` · `--radius-sm: 2px` · `--radius-md: 3px`. Não há raio maior.

## Movimento

`prefers-reduced-motion` respeitado globalmente em `app.css` (inclui o
`flyTo` do mapa, que precisa checar a media query antes de animar).

## Convenção

- Primitivo nativo antes de Melt; Melt antes de escrever um combobox à mão.
- Foco sempre visível, sempre no acento — foco **é** seleção, é o mesmo trabalho.
- Cor nunca é o único indicador de nada.
