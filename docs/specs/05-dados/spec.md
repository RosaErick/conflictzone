# Spec — A tabela de ocorrências (`/dados`)

## O quê

A camada 3 — analista — em uma rota própria: a lista bruta de ocorrências do
recorte corrente, paginada e ordenada **pelo servidor**, com detalhe por
ocorrência e export do recorte em CSV e JSON.

## Por quê

A tabela existe porque em algum momento alguém precisa **conferir a linha**. O
lede afirma, o mapa localiza, as figuras sustentam — e nada disso substitui
poder olhar a ocorrência de terça à noite em Bangu e exportar o período para
uma planilha.

Ela sai da superfície principal por decisão registrada (ADR-010): era a maior
fonte de "cara de dashboard" na página inicial anterior — uma tabela de 8
colunas com o mesmo peso visual do mapa, logo abaixo dele. Em rota própria ela
deixa de competir com o achado e passa a ser o que sempre foi: o instrumento de
quem já leu o achado e quer o dado.

**Server-side não é detalhe de performance, é honestidade.** Ordenar e paginar
no cliente ordenaria a *página*, não o *recorte* — "as 20 ocorrências com mais
vítimas" viraria "as com mais vítimas entre estas 20", que é uma afirmação
diferente e falsa. O backend tem `ordering` e `page`/`take` exatamente para
isso.

## Fora de escopo

- Ordenar por cidade ou por feridos (o backend aceita, mas não há coluna).
- Ordenação múltipla — o backend aceita um campo por vez.
- Seleção de linhas, edição, qualquer escrita: o app é read-only.
- Export do **dataset inteiro** do período: o export leva o que a página
  mostra. Exportar 40 mil linhas exige paginar o fetch em background e não cabe
  neste ciclo — está no ledger do roadmap.
- Focar a ocorrência no mapa a partir da linha (o mapa vive em `/`, e a ponte
  entre rotas é outro problema).
- Mini-mapa dentro do detalhe. O React tinha um; ele instanciava um MapLibre por
  abertura de modal para mostrar um marcador. As coordenadas estão no diálogo em
  texto, e o mapa da rota `/` é o lugar do mapa.

## Critérios de aceite

Seams:

- `lib/data/table.ts` — estado da tabela (página, tamanho, ordenação) e a
  tradução dele para params de requisição. Puro, sem framework, sem DOM.
- `lib/query/table.ts` — a query que consome esses params.
- `lib/components/table/*` — a interação e a semântica de tabela.

### AC-1 — A página vai para o servidor

**Dado** o estado da tabela na página 3 com 50 itens por página
**Quando** os params da requisição são montados
**Então** eles carregam `page: 3` e `take: 50`

*Seam: `tableQueryParams`.*

### AC-2 — O tamanho de página escolhido vira `take`

**Dado** cada tamanho oferecido (10, 20, 50, 100)
**Quando** ele é aplicado ao estado
**Então** o `take` da requisição é exatamente esse número

*Seam: `applyPageSize` + `tableQueryParams`.*

### AC-3 — Trocar o tamanho de página volta para a página 1

**Dado** a tabela na página 7 com 10 itens por página
**Quando** o usuário troca para 100 itens por página
**Então** o estado resultante está na página 1

*Sem isso a tabela pede uma página que pode não existir mais e responde com o
vazio — que o leitor lê como "não há dados", não como "você saiu da faixa".*

### AC-4 — O primeiro clique numa coluna ordena decrescente no servidor

**Dado** a tabela sem ordenação
**Quando** o usuário clica no cabeçalho "Vítimas"
**Então** os params carregam `ordering: '-fatalities'`

*Decrescente primeiro porque é o que se procura: mais recente, mais vítimas.*

### AC-5 — O segundo clique inverte para crescente

**Dado** a tabela ordenada por `-fatalities`
**Quando** o usuário clica no mesmo cabeçalho
**Então** os params carregam `ordering: 'fatalities'`

### AC-6 — O terceiro clique remove a ordenação

**Dado** a tabela ordenada por `fatalities`
**Quando** o usuário clica no mesmo cabeçalho
**Então** os params **não** carregam `ordering`, e o backend volta ao padrão dele

### AC-7 — Clicar em outra coluna recomeça em decrescente

**Dado** a tabela ordenada por `type` (crescente)
**Quando** o usuário clica no cabeçalho "Data/Hora"
**Então** os params carregam `ordering: '-date'`

*O ciclo é por coluna, não global: herdar a direção da coluna anterior faz o
primeiro clique numa coluna nova produzir uma ordem que ninguém pediu.*

### AC-8 — Trocar a ordenação volta para a página 1

**Dado** a tabela na página 5
**Quando** a ordenação muda por clique em qualquer cabeçalho
**Então** o estado resultante está na página 1

*Página 5 de uma ordem é um recorte sem relação nenhuma com a página 5 de
outra. Manter o número é manter um endereço que perdeu o sentido.*

### AC-9 — As quatro colunas ordenáveis mapeiam os campos do backend

**Dado** a tabela renderizada
**Quando** as colunas ordenáveis são lidas
**Então** são exatamente Data/Hora → `date`, Localização → `neighborhood`,
Tipo → `type`, Vítimas → `fatalities`

*A mesma allowlist do `ORDERING_FIELDS` do backend. Um campo fora dela devolve
400.*

### AC-10 — O estado de ordenação é anunciado

**Dado** uma coluna e a ordenação corrente
**Quando** o `aria-sort` daquela coluna é resolvido
**Então** ele é `descending` para `-campo`, `ascending` para `campo`, e `none`
para qualquer coluna que não seja a ordenada

*Seam: `ariaSort`. A seta é cor e forma; `aria-sort` é o que existe para quem
não vê a seta.*

### AC-11 — O cabeçalho ordenável é um botão de verdade

**Dado** um usuário de teclado
**Quando** ele tabula pelo cabeçalho
**Então** cada coluna ordenável recebe foco visível e responde a Enter e Espaço

*`<button>` dentro do `<th>` — não `<th onclick>`. Seam: DOM.*

### AC-12 — A linha abre o detalhe daquela ocorrência

**Dado** a tabela com linhas
**Quando** o usuário aciona o controle de detalhe de uma linha
**Então** abre um diálogo com os campos daquela ocorrência: id, data, hora,
bairro, cidade, tipo, fatalidades, feridos, presença policial e coordenadas

*Seam: DOM. É um `<button>` na linha, e não `onclick` na `<tr>`: uma linha
clicável não recebe foco nem responde a Enter, e o React fazia exatamente isso.*

### AC-13 — O detalhe fecha por Esc

**Dado** o detalhe aberto
**Quando** o usuário aperta Esc
**Então** ele fecha e o foco volta para a página

*`<dialog>` nativo com `showModal()` dá isso sem código (ADR-006). Seam: DOM.*

### AC-14 — O recorte filtrado é o recorte da tabela

**Dado** filtros ativos (período, tipo, polícia, vítimas)
**Quando** os params da tabela são montados
**Então** eles preservam todos os params de filtro, além de página e ordenação

*Seam: `tableQueryParams`. Uma tabela que ignora um filtro ativo mostra dado de
outro recorte com a cara do recorte pedido.*

### AC-15 — O filtro de horário é aplicado no cliente, sobre a página

**Dado** uma página de resultados e o filtro de horário em "Madrugada"
**Quando** as linhas visíveis são resolvidas
**Então** só sobram as linhas daquela página cujo horário cai na faixa

*Seam: `visibleRows`. A API não tem parâmetro de hora — atalho deliberado,
registrado no ledger do roadmap. A consequência é visível e precisa ser dita na
interface: **a contagem por página varia**, e o total continua sendo o total do
servidor, sem o filtro de horário.*

### AC-16 — O export leva exatamente as linhas exibidas

**Dado** uma página com o filtro de horário ativo
**Quando** o export é acionado
**Então** ele recebe a mesma lista que a tabela desenha, não a página bruta

*Seam: `visibleRows`, chamado uma vez e compartilhado por tabela e export.
Export e tela discordando é o defeito mais caro desta feature: quem exporta usa
o arquivo, não a tela, para afirmar algo em público.*

### AC-17 — Sem linhas exibidas, o export não é oferecido

**Dado** nenhuma linha visível
**Quando** o menu de export é resolvido
**Então** ele está desabilitado

*Seam: `canExport`. Um CSV só com cabeçalho é pior que nenhum: ele parece um
resultado.*

### AC-18 — Erro nunca é desenhado como tabela vazia

**Dado** uma requisição que falhou, mesmo com as linhas da página anterior em
memória
**Quando** o estado da tabela é resolvido
**Então** ele é `error`, e nenhuma linha é apresentada como resultado corrente

*Seam: `resolveTableState`. É o mesmo princípio do `dataState.ts`: zero é uma
afirmação sobre o mundo, e a gente não afirma o que não sabe.*

### AC-19 — Vazio bem-sucedido é distinto de erro

**Dado** uma requisição bem-sucedida que voltou sem linhas
**Quando** o estado da tabela é resolvido
**Então** ele é `empty`, com texto que aponta para os filtros e não para falha

### AC-20 — A tabela não colapsa ao trocar de página

**Dado** a página 2 sendo buscada
**Quando** a requisição está em voo
**Então** as linhas da página anterior continuam na tela, marcadas como
desatualizadas, e a altura da região não salta

*`placeholderData: keepPreviousData`. Seam: `lib/query/table.ts` + layout.*

### AC-21 — Os números da tabela são tabulares

**Dado** qualquer coluna numérica
**Quando** os valores mudam entre páginas
**Então** a largura da coluna não muda

*`app.css` já aplica `tabular-nums` a `table td, table th` — o que este critério
cobra é usar `<table>` de verdade em vez de `<div>`s com grid.*

## Notas

- `exportToCSV`, `exportToJSON`, `filterByTimeOfDay` e `filtersToApiParams` já
  existem e já são testados em `lib/data/filters.ts`. `pageRange` (faixa de
  páginas com reticências), `resolveDataState` e `transformOccurrences` idem.
  Nada disso é reimplementado aqui.
- `TableSort` já está em `lib/data/ui-types.ts`, portado do repo React.
- **Risco de ambiente, não de código:** o roadmap registra que a VM de produção
  roda um backend anterior ao `ordering`. Se o parâmetro for ignorado lá, a
  ordenação vira no-op silencioso em produção enquanto funciona em dev. O
  critério é sobre a requisição emitida (AC-4…AC-7), que é a parte deste repo.
