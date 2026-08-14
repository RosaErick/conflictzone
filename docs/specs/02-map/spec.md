# Spec — O mapa

## O quê

O mapa é o **primeiro visual** da página (ADR-001), não o quarto card. Mantém
todas as capacidades do mapa React, corrige a densidade que nunca funcionou, e
ganha o coroplético por bairro.

## Por quê

Concentração espacial *é* o achado neste dataset, e o mapa é o ativo mais forte
do app. No frontend anterior ele estava a 40% de profundidade de scroll com o
mesmo peso visual de um gráfico de barras.

## Paridade obrigatória

O usuário exigiu paridade integral. Herdado do React:

modo pontos com clustering no cliente (quebras em 5 e 10) · modo densidade ·
legenda de severidade · popup de detalhe · busca "ir para um bairro" com `flyTo` ·
tela cheia · modo + viewport persistidos (precedência **URL > localStorage >
default**) · `flyTo` disparado de fora (clique numa linha) · filtro de tipo
fluindo para o mapa.

## 🐛 Paridade com a intenção, não com o comportamento

`useDensity` no React exigia `Boolean(params?.bbox)`, mas o chamador passava sem
bbox de propósito ("densidade da cidade inteira"). A query **nunca habilitou**.
O modo heatmap vinha caindo em silêncio no fallback de pesar 2.000 pontos crus, e
`/occurrences/density/` não era chamado por ninguém.

Ou seja: **a densidade nunca funcionou em produção.** Os critérios abaixo afirmam
o comportamento pretendido, não o observado.

## Novo

Coroplético por bairro a partir de GeoJSON estático (ADR-009). É a diferença
entre um borrão e *"Complexo do Alemão"* — que é o que morador e jornalista
conseguem ler.

## Fora de escopo

Timeline (cortada até ter auto-play — ADR-010) · export de imagem (custo de
`preserveDrawingBuffer`) · qualquer mudança de backend.

## Critérios de aceite

Seams: `lib/map/*` (puro) para a lógica; a instância MapLibre para o resto.

### ~~AC-1~~ — superseded by AC-16

~~**Dado** um recorte com ocorrências e o modo densidade ativo, **quando** o mapa
carrega, **então** a camada é alimentada por células vindas de
`/occurrences/density/`.~~

**Por que caiu.** O critério assumia que a grade agregada era a entrada certa do
campo de calor, e que os pontos crus do React eram só um fallback acidental. É o
contrário: a camada `heatmap` do MapLibre **já faz a própria estimativa de
densidade**, somando um kernel por feature dentro do raio. Entregar a ela uma
grade pré-binada em células de ~2 km bina o dado duas vezes, e o desenho vira uma
malha de bolhas igualmente espaçadas — reticulado visível, não mapa de calor.

O AC-1 estava certo sobre o **bug** (a query nunca disparava) e errado sobre o
**remédio**. O bug segue corrigido e coberto por AC-2.

### AC-16 — O campo de calor vem de ocorrências

**Dado** um recorte com ocorrências e o modo densidade ativo
**Quando** o mapa desenha o campo de calor
**Então** a fonte da camada são as ocorrências individuais, numa fonte **sem
cluster**, e não a grade agregada

*Fonte com cluster também não serve: o heatmap enxergaria bolhas de cluster em
vez de ocorrências.*

### AC-2 — Densidade sem bbox é válida

**Dado** o modo densidade e nenhum bbox (cidade inteira)
**Quando** o dado é pedido
**Então** a requisição acontece

*O bug era exatamente esta condição sendo tratada como inválida.*

### AC-3 — Célula acompanha o zoom

**Dado** o modo densidade em zoom baixo e depois em zoom alto
**Quando** o `cell` é derivado
**Então** ele fica dentro do limite do backend (0.001–0.05) e diminui ao aproximar

### AC-4 — Pontos agrupam com as quebras herdadas

**Dado** o modo pontos com ocorrências suficientes em zoom baixo
**Quando** o mapa renderiza
**Então** os grupos usam as quebras de 5 e 10 e a legenda mostra os mesmos valores

### AC-5 — Legenda e camada não divergem

**Dado** qualquer modo do mapa
**Quando** legenda e camada são pintadas
**Então** as duas leem as mesmas constantes de `lib/viz/colors.ts`

### AC-6 — Coroplético pinta bairro por intensidade

**Dado** o GeoJSON de bairros carregado e um breakdown por bairro
**Quando** o modo coroplético está ativo
**Então** cada polígono recebe o degrau da rampa sequencial correspondente à sua
contagem

### AC-7 — Bairro sem dado é distinguível de bairro com zero

**Dado** um bairro ausente do breakdown e um bairro com contagem 0
**Quando** o coroplético pinta
**Então** os dois são visualmente distintos entre si e do degrau mais claro

*Pintar "sem dado" como "zero" é afirmar o que não se sabe.*

### AC-8 — GeoJSON não entra no bundle inicial

**Dado** um carregamento a frio da página
**Quando** o chunk de entrada é servido
**Então** ele não contém o GeoJSON de bairros nem o MapLibre

### AC-9 — Precedência de estado do mapa

**Dado** um modo na URL e um modo diferente no `localStorage`
**Quando** o mapa inicializa
**Então** o da URL vence

### AC-10 — Viewport sobrevive ao reload

**Dado** um usuário que moveu o mapa e recarregou
**Quando** o mapa inicializa sem viewport na URL
**Então** ele restaura a última viewport do `localStorage`

### AC-11 — Ir para um bairro voa até ele

**Dado** um bairro escolhido na busca
**Quando** a seleção acontece
**Então** o mapa faz `flyTo` no centroide daquele bairro

### AC-12 — Foco externo voa e repete

**Dado** um pedido de foco vindo de fora do mapa, com as mesmas coordenadas de um
pedido anterior
**Quando** o pedido chega
**Então** o mapa voa de novo

*Coordenada repetida não pode ser tratada como "nada mudou".*

### AC-13 — Movimento reduzido é respeitado

**Dado** um leitor com `prefers-reduced-motion: reduce`
**Quando** um `flyTo` acontece
**Então** a câmera salta sem animar

### AC-14 — O mapa cai sozinho

**Dado** uma falha ao inicializar o WebGL ou ao baixar o chunk do mapa
**Quando** o erro acontece
**Então** o resto da página continua utilizável e o mapa mostra um estado de erro
próprio

### AC-15 — Filtro de tipo alcança o mapa

**Dado** um filtro de tipo ativo
**Quando** o mapa busca pontos ou densidade
**Então** o filtro está na requisição

## Notas

- `lib/map/map.ts` (`cellForZoom`, thresholds) e `lib/map/mapPrefs.ts`
  (precedência) já foram portados **com testes**. AC-3, AC-9 e AC-10 provavelmente
  já passam — confirmar antes de reimplementar.
- Basemap `positron` continua (ADR-005): agora combina com o tema claro.
- Popup: componente Svelte montado no DOM do popup, desmontado no `close`. O
  React já tinha resolvido isso (sem string HTML, sem `getElementById`); não
  regredir.
- Verificar arquivo e licença do GeoJSON (data.rio / IPP) **antes** de commitar.
  Simplificar; medir o peso e anotar no ledger.
