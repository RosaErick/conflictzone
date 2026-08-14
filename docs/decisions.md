# Decisões (ADR)

Cada decisão aqui saiu de uma sessão de grilling (2026-08-13) que mapeou o
frontend React anterior e decidiu o que este repo seria. Registro o **contexto**
e a **alternativa rejeitada**, porque daqui a seis meses a alternativa vai voltar
a parecer boa e o custo de re-decidir é o que este arquivo evita.

---

## ADR-001 — Instrumento explicativo em camadas, não dashboard

**Decisão.** Uma superfície, três profundidades: morador → jornalista → analista.
A página afirma um achado em texto antes de qualquer gráfico.

**Contexto.** O público é genuinamente os três. A resposta óbvia — servir os três
igualmente — é exatamente o que produziu o frontend anterior: um card por
necessidade, empilhado, sem hierarquia, nada primário. Camadas resolvem sem
escolher um público só: cada camada ganha profundidade, não um bloco próprio.

**Rejeitado.** (a) Escolher um público primário e mandar os outros embora.
(b) Duas superfícies (`/` explicativo + `/explorar` console) — honesto, mas dobra
o trabalho de design e divide a atenção.

---

## ADR-002 — Svelte + SvelteKit, greenfield

**Decisão.** Repo novo em SvelteKit 5 (runes) + `adapter-static`. O React em
`../fogo-cruzado-insights-main` está congelado.

**Contexto.** A conta de migração pura (~8.500 LOC reescritas para paridade) só
faz sentido porque **a UI ia ser reescrita de qualquer jeito** — o layout é novo.
Com isso o custo marginal do Svelte cai para a camada de primitivos + o port da
camada de dados. O `IncidentMap` React (624 LOC, 17 hooks envolvendo uma lib
imperativa de WebGL) é o gênero em que React é pior e Svelte é melhor.

Confirmado na prática: a camada pura portou com **rewrite de import path apenas**
— 76 testes verdes sem tocar lógica.

**Por que SvelteKit e não Svelte+Vite puro.** O fator decisivo é **URL como
estado**. Link compartilhável do recorte filtrado é feature de produto para o
jornalista, não conveniência. SvelteKit dá `$page.url.searchParams` + `goto(...,
{replaceState, keepFocus, noScroll})` — histórico, foco e scroll corretos de
graça. À mão isso é fiddly e quebra silenciosamente. `/sobre` ainda ganha
prerender real. Hospedagem estática idêntica, R$0 nos dois casos.

**Custo aceito.** SvelteKit traz duas maneiras de buscar dado (`load` vs
svelte-query). Mitigado por regra dura no `CLAUDE.md`: `load` nunca busca dado
de API.

---

## ADR-003 — Linguagem visual editorial; morte do vidro, brilho e gradiente

**Decisão.** Referência: gráfico de imprensa (FT / Reuters Graphics / NYT
Upshot), com a disciplina de proveniência da viz cívica (Our World in Data).
Superfícies separadas por **fio de 1px e espaço branco**, não por cards
flutuantes.

Morreram, do CSS anterior: `.glass-card` (`backdrop-blur-xl`), `.stat-glow` e
`.danger-glow` (`box-shadow: 0 0 40px`), `.gradient-text`, `hover:scale-[1.02]`.
`--radius` caiu de `0.75rem` para `0–3px`.

**Contexto.** A queixa de origem era "parece um app de Lovable". O diagnóstico
foi ~60% layout (pilha indiferenciada de cards coequais) e ~40% decoração. Trocar
só a decoração não resolveria; por isso o layout também foi refeito (ADR-001).

**Ponto específico:** o laranja da marca fazia **quatro** trabalhos ao mesmo tempo
(`--primary`, `--chart-1`, `--ring`, e destaque). Quando o acento está em todo
lugar, nada lê como ênfase. Agora tem **um** trabalho: a seleção corrente.

---

## ADR-004 — Cor segue a função, e é computada, não escolhida no olho

**Decisão.** Magnitude → sequencial (uma matiz, light→dark, monótona em OKLab L).
Identidade → categórico (ordem de slot fixa, nunca ciclada, atribuída pela
entidade e nunca pelo rank). Estado → status (reservado, nunca vira série).

**Rampa anterior estava errada.** `heatmapCellColor` girava a matiz de 45° (âmbar)
a 0° (vermelho) — isso é rampa de **duas matizes**, não sequencial. Substituída
por uma rampa de matiz única em 5 degraus discretos, que também torna a legenda
**exata** em vez de aproximada (os mesmos 5 baldes da célula).

**Validação é obrigatória e é script**, não julgamento:

```
node scripts/validate_palette.js "#2a78d6,#eb6834,#1baf7a" --mode light
```

Resultado registrado: passa tudo, pior par adjacente CVD ΔE 9.2. **Escurecer o
slot 3 não é opção** — `#0f8a5f` derruba a separação CVD para ΔE 5.2 (falha
dura). O WARN de contraste do `#1baf7a` (2.74:1) **não é dispensável**: obriga
legenda + rótulo direto em qualquer gráfico que use o slot 3.

---

## ADR-005 — Claro por padrão

**Decisão.** Light-first, toggle mantido, basemap `positron` mantido.

**Contexto.** O app anterior era `defaultTheme="dark"` — mas o `MAP_STYLE` é
OpenFreeMap **positron**, um basemap **claro**. O visual principal brigava com o
tema desde o primeiro dia. Escuro é convenção de terminal; viz editorial é
majoritariamente clara. Resolve o conflito de graça e a ponta baixa da rampa de
densidade para de sumir.

---

## ADR-006 — Primitivos nativos primeiro, Melt UI só nos buracos

**Decisão.** `<dialog>`, Popover API, `<details>`, elementos de formulário
nativos. Melt UI **só** para combobox e listbox/select.

**Rejeitado — e por quê, já que foram propostos.** shadcn-svelte reproduz o
vocabulário exato de que estamos fugindo. **DaisyUI** e **Flowbite** são piores
para este caso, não melhores: são bibliotecas *estilizadas*, com aparência mais
imediatamente reconhecível como template do que a do shadcn. Serviriam para
construir a mesma falha com outra impressão digital.

O que fazia o app anterior parecer genérico não era o *comportamento* do shadcn —
era a decoração por cima e o layout. Adotar uma lib com opinião visual **mais
forte** anda para trás.

**Precedente interno:** o `TemporalHeatmap` anterior já era CSS grid puro, sem
lib nenhuma. É assim que este projeto já trabalha quando ninguém entrega uma
biblioteca de componentes.

---

## ADR-007 — Observable Plot para gráfico

**Decisão.** Observable Plot, com SVG à mão onde o Plot atrapalhar.

**Contexto.** Recharts é React-only — a escolha do Svelte forçou a decisão de
qualquer forma. Mas a direção já era essa: **o teto visual era o Recharts, não o
React**. Os defaults do Recharts *são* a aparência genérica de dataviz. Plot é
agnóstico de framework (logo, o caminho de menor atrito em Svelte, não uma
concessão), tem eixos e ticks decentes por padrão, e dá small multiples quase de
graça — que é o movimento que mais lê como "instrumento" em vez de "dashboard".

---

## ADR-008 — Rio apenas, declarado como escopo

**Decisão.** Escopo travado no Rio, **dito no cabeçalho** como escopo editorial.

**Contexto.** No app anterior a região era um botão `disabled` acinzentado, que
lê como feature inacabada em vez de decisão. O Fogo Cruzado cobre também
Recife e Bahia; multi-metrópole é v2 com custo real de backend.

---

## ADR-009 — Polígonos de bairro como asset estático

**Decisão.** Servir o GeoJSON de bairros do Rio de `static/`, carregado junto do
chunk do mapa.

**Contexto.** O roadmap anterior marcava o coroplético como **⛔ bloqueado no
backend** ("precisa que a API sirva polígonos"). **Isso estava errado.** Os
limites de bairro do Rio são dado público aberto (data.rio / IPP). Um GeoJSON
simplificado em `static/` é frontend-only e custa R$0 — exatamente a restrição do
projeto. Não era dependência de backend; era uma decisão de peso de bundle que
nunca tinha sido tomada.

Isso importa para o produto: heatmap mostra **borrão**; coroplético mostra
*"Complexo do Alemão"* — que é o que morador e jornalista conseguem ler.

⚠️ Verificar arquivo e licença antes de commitar.

---

## ADR-010 — Cortes deliberados

**Decisão.** Não vêm para este repo:

| Cortado | Por quê |
|---|---|
| Onboarding tour (Dialog de 3 passos) | Página explicativa com lede não precisa de um diálogo explicando a si mesma |
| Toggle "comparar períodos" | O lede afirma a comparação sempre; o toggle vira redundante |
| Toggle denso/confortável | Já tinha sido removido no React por baixo valor |
| ~~Tabela na superfície principal~~ | **Revertido a pedido (2026-08-13).** Ver abaixo. |
| Timeline do mapa | **Condicional:** só entra com auto-play. Stepping manual nunca ganhou o follow-up |

**Critério comum.** Cada um existia porque *dava* para existir, não porque a
página precisava. Carregar isso para o repo novo é como o repo novo vira o velho.

### Revisão — a tabela volta para a superfície principal

O argumento original (tabela = camada 3, e a maior fonte de "cara de dashboard")
não sobreviveu ao uso: mandar o leitor para outra rota só para ver as linhas
quebra o fluxo de "vi o achado → quero conferir a evidência", que é exatamente o
percurso que a ADR-001 quer.

A tabela volta para `/`, **abaixo das figuras**, com os controles de filtro
repetidos logo acima dela. Não é duplicação de estado — são duas vistas do mesmo
`filters`, então mexer numa reflete na outra na hora. O motivo é concreto:
mudar o recorte para reler a tabela não pode exigir rolar a página inteira de
volta.

`/dados` continua existindo como endereço próprio (linkável, útil para mandar o
recorte já ordenado a alguém) e usa **o mesmo componente**, não uma segunda
implementação — `components/table/TableSection.svelte`.

---

## ADR-011 — O lede se cala em vez de hedgear

**Decisão.** O lede é uma função pura sobre números que a API já devolve, com
pisos duros. Abaixo do piso ele **não aparece** — não aparece com ressalva.

**Contexto.** Afirmar sobre dado de violência é responsabilidade editorial real.
"Alta de 12%" sobre 8→9 ocorrências é ruído apresentado como achado. Sem
linguagem causal, sem adjetivo, sem "violência dispara".

Consome `lib/data/dataState.ts`, que já classifica `loading | stale | error |
empty | ready`. Em `stale` ou `error`, sem lede.

Critérios exatos em `docs/specs/01-lede/spec.md`.


---

## ADR-012 — Dock de filtros: `sticky` com dois estados visuais

**Decisão.** Uma barra única, `position: sticky`, que nasce **no lugar dela**
(abaixo do mapa) e sobe para o topo quando o leitor rola. Inline ela é parte da
página — sem sombra, alinhada ao conteúdo. Grudada, assume aparência de camada
flutuante: sombra e leve recuo lateral.

**Duas tentativas erradas antes, e as duas ensinaram algo.**

1. **`sticky` dentro de um invólucro de espaçamento.** `sticky` só viaja dentro
   do **pai**; um invólucro da altura da própria barra faz ela rolar para fora
   sem erro nenhum. Parece "não funciona" com o CSS correto. Por isso o dock é
   **filho direto do `<main>`** e a margem mora nele. Foi este bug que me fez
   concluir, errado, que `sticky` não servia.
2. **`fixed` revelado por scroll.** Resolvia o "sempre à mão", mas tirava a barra
   do fluxo: ao abrir a página os controles não existiam em lugar nenhum, e era
   preciso rolar às cegas para descobrir que havia filtros. Trocar o mecanismo
   para consertar um bug de layout foi a decisão errada.

O `IntersectionObserver` continua, agora só para saber **quando trocar a
aparência** — não para mostrar ou esconder.

**Uma instância.** Antes os controles apareciam duas vezes (abaixo do mapa e
acima da tabela). Duas vistas do mesmo estado funcionam, mas dobram o ruído e a
área de erro.

**Compacto por decisão.** O período fica sempre visível (é o mais trocado) e os
outros quatro entram numa revelação, para a barra ocupar **uma linha**. Grudada
no topo, uma barra de três linhas cobriria justamente o que se está lendo.

**Exceção à ADR-003.** O dock tem sombra. A ADR-003 proíbe sombra como
decoração; aqui ela é **função** — um elemento que flutua sobre o conteúdo
precisa de elevação para não parecer quebrado. É a única sombra do projeto.

---

## ADR-013 — Tema do mapa separado do tema da página

**Decisão.** O mapa tem preferência própria (`auto` | `light` | `dark`),
persistida à parte. `auto` é o padrão e segue a página.

**Contexto.** O basemap é **imagem**, não interface. Quem lê no escuro nem sempre
quer o mapa escuro: o basemap claro tem mais contraste com os pontos e é o que
redação usa para publicar. O inverso também vale — página clara com mapa escuro
faz o campo de calor saltar. Amarrar os dois força uma escolha que não é a mesma
pergunta.

---

## ADR-014 — Agrupamento é hexágono; ocorrência é quadrado

**Decisão.** Agrupamento = **hexágono** de topo plano com o número dentro.
Ocorrência individual = **quadrado** sólido.

**Contexto.** As duas começaram como bolha cheia, e só o tamanho separava. Anel
vazado contra disco sólido já ajudava, mas **dois círculos ainda pedem
comparação**: o leitor precisa olhar preenchimento e diâmetro para decidir o que
é o quê.

**Por que hexágono.** É a forma canônica de **agregação espacial** — é o que um
hexbin desenha —, então a marca já diz "isto é um balde de várias" antes de
qualquer legenda. E contra o quadrado ela se separa num relance. Topo plano, e
não de ponta: dá mais largura útil no meio, que é onde o número fica.

Forma sobrevive ao daltonismo, ao zoom e à impressão em preto e branco; tamanho e
cor sozinhos não sobrevivem a nenhum dos três. A legenda repete a forma, não só a
cor.

**Custo técnico assumido.** A camada `circle` do MapLibre só desenha círculo,
então a ocorrência individual virou uma camada `symbol` com ícones gerados em
runtime e registrados por `addImage` — três imagens pré-coloridas (uma por
gravidade), regeradas na troca de tema porque `setStyle` limpa o registro.
Pré-coloridas e não SDF tingida por expressão: SDF suaviza a borda e come
justamente o canto, que aqui é a informação.

**Efeito colateral registrado.** Como a cor do agrupamento virou traço de 2.5 px,
os degraus da rampa subiram de `1 · 3 · 4` para `2 · 3 · 4`: preenchimento
perdoa cor pálida, contorno não.


---

## ADR-015 — Ícone por família de tipo; 18 tipos viram 5

**Decisão.** A ocorrência individual é desenhada com um ícone da **família** do
tipo (polícia · confronto · roubo · bala perdida · outros), mantendo a **cor**
por gravidade. Forma diz o que houve; cor diz quão grave.

**Por que não os 18 tipos.** A API devolve 18. O custo computacional de 54
ícones (18 × 3) seria irrelevante — cerca de 1 MB de `ImageData` e ~35 ms de
canvas, uma vez. O custo é **cognitivo**: o limite útil de símbolos categóricos
distinguíveis é ~5–7. Dezoito viram uma legenda que ninguém lê. O tipo exato
continua no popup, a um clique.

**Duas legendas pequenas, não uma de quinze.** Cinco formas + três cores é
legível; quinze combinações não seriam.

**Detalhes que importam.** A família é classificada **uma vez**, ao montar o
GeoJSON — não numa expressão de paint, que o MapLibre reavalia por feature. A
expressão é `match` (lookup) e não `case` encadeado (avaliação sequencial).
Colisão de símbolos fica desligada (`icon-allow-overlap`), que é a parte cara de
uma camada `symbol`.

**Sem porta de zoom.** Foi decisão explícita do usuário: ícone sempre que a
marca for individual, não só a partir de z13.

---

## ADR-016 — Basemap escolhível, todos keyless

**Decisão.** Três opções, todas do OpenFreeMap: **Mínimo** (`positron`/`dark`),
**Detalhado** (`liberty`), **OSM completo** (`bright`). Padrão: mínimo.

**MapTiler está fora por medição, não por gosto**: responde **403 sem chave** —
é serviço pago, e custo R$0 é lei (ADR-005).

**O padrão continua mínimo de propósito.** `positron` tem 55 camadas contra 119
do `bright`. Cartografia editorial usa basemap pobre para o dado saltar; um mapa
bonito sozinho compete com os pontos. Quem quiser o OSM completo escolhe.

Custo de implementação: quase zero. A máquina de `setStyle` + reconstrução de
fontes, camadas e ícones no `styledata` já existia por causa do tema do mapa.

---

## ADR-017 — Lede rotativo: mesma geração, mais leituras

**Decisão.** Quando o recorte sustenta mais de uma leitura, a manchete alterna
entre elas a cada 4 s. Clicar no lede pausa.

**O que NÃO mudou.** `buildLede()` continua sendo a função pura que decide o que
pode ser afirmado e o que tem que calar, com os mesmos pisos (ADR-011).
`buildAngles()` não inventa afirmação: monta ângulos a partir de números que já
vieram de `/stats/`, e cada ângulo tem **piso próprio** — 5 mortes, 5 feridos,
25% de presença policial. Ângulo sem base não entra; não vira campo vazio
piscando.

**A abertura é fixa.** "Nos últimos 32 dias: 30 ocorrências no Rio de Janeiro"
se repete em todos os ângulos; só o complemento muda. O número principal não
pode piscar, ou o leitor perde a âncora.

**Pausa no próprio texto.** Um texto que se troca sozinho enquanto se lê é
hostil, e o controle tem que estar onde o olho já está. Com um ângulo só não há
rotação nem botão — controle que não faz nada é pior que nenhum.
`prefers-reduced-motion` desliga a alternância automática.


---

## ADR-018 — Comparação tem DUAS leituras: cortina e diferença

**Decisão.** O modo `comparar` tem **duas leituras** da mesma comparação, e as
duas ficam:

- **Cortina** — o campo de calor de cada período, revelado ao arrastar um
  divisor. Responde *"como era cada período"*.
- **Diferença** — onde subiu (vermelho) e onde caiu (azul), já calculado.
  Responde *"o que mudou"*.

São perguntas diferentes, e trocar uma pela outra perde metade.

### O erro de percurso, registrado

Eu **removi a cortina** ao construir o mapa de diferença. Isso não foi pedido: o
pedido era melhorar a comparação, e eu troquei em vez de somar. A cortina
voltou.

O diagnóstico que motivou a diferença continua válido — a cortina sozinha
obrigava a comparar de memória (você via um período no oeste e o outro no leste)
e não trazia número nenhum. Mas isso justificava **acrescentar** a leitura de
diferença, não apagar a outra.

O que a cortina realmente precisava, e ganhou:

1. **Períodos escolhidos**, em vez de travados em "o anterior de mesma duração".
2. **Rótulos com as datas** (`12/06/26 – 13/07/26`) em vez de "Período anterior"
   / "Período atual", que não diziam qual era qual.
3. **Números**, que agora vêm da frase de resumo, compartilhada pelas duas
   leituras.

### Aqui a grade é a unidade, e não um artefato

Alimentar o `heatmap` com a grade agregada produzia reticulado, porque a camada
já faz a própria estimativa de densidade e o dado saía binado duas vezes
(ver a nota em `layers.ts`). Na diferença a grade **é** a análise: diferença só
existe entre baldes comparáveis, e a mesma célula nos dois períodos é
exatamente isso. Os dois períodos são pedidos com o **mesmo `cell`** — sem isso
as células não casam e a comparação é lixo.

### Rampa divergente, verificada por script

Duas matizes + cinza neutro no meio, croma crescendo do centro para as pontas.
Medido: meio com croma 0.005 nos dois modos, monotonicidade de croma PASS nos
dois braços, pontas com CVD ΔE 21.1 (claro) e 18.0 (escuro).

⚠️ Rodar o validador **categórico** nesta rampa falha por construção — ela
atravessa a banda de lightness de propósito. A porta de uma divergente é
neutralidade do meio e monotonicidade por braço, não separação adjacente.

**Cor e raio codificam a mesma grandeza**, deliberadamente: cor sozinha some
numa célula pequena; raio sozinho não diz para que lado foi.

**Célula estável não é desenhada.** Um mapa coberto de cinza esconde as poucas
células que de fato mudaram — e é justamente nelas que está a notícia.

### O que faltava para valer produção

Registrado porque a primeira entrega do mapa de diferença **funcionava** e mesmo
assim não estava pronta:

- **Abria vazio.** Ao ganhar os seletores, perdeu-se o padrão que a cortina
  tinha: "depois" = recorte da página, "antes" = o anterior de mesma duração.
  Ganhar flexibilidade não pode custar o estado inicial — abrir num mapa vazio
  obriga a configurar antes de ver qualquer coisa. Agora vem semeado.
- **Célula seguia o zoom.** A unidade de análise mudava enquanto o leitor
  navegava: células se juntavam, deltas somavam diferente, e a escala da rampa
  (que sai do maior movimento observado) mudava de sentido embaixo dele.
  Comparação precisa de balde **estável** — aproximar revela detalhe, não
  reescreve o resultado. `cell` fixo em 0.01.
- **Datas sem saneamento.** O `<input type="date">` é nativo e aceitava 1998 ou
  o ano que vem sem reclamar, produzindo comparação contra o vazio com cara de
  resultado. Agora pontas invertidas trocam e o intervalo é preso ao chão e ao
  teto do dataset, como o seletor principal já fazia.
- **Sem avisos editoriais.** Comparar 30 dias contra 365 e ler "60% a menos" é
  conclusão errada com aparência de dado. O app avisa — sem bloquear — quando as
  durações divergem mais de 20%, quando os períodos se sobrepõem (as mesmas
  ocorrências entrando nos dois lados da conta) e quando são idênticos. Mesma
  disciplina dos pisos do lede: quando o número engana, diga.
- **Não era compartilhável.** Todo o resto do recorte vive na URL; a comparação
  não. Agora entra na query string **ao entrar no modo** e sai ao sair —
  escrever na montagem encheria a URL de quem nunca compara, e nunca escrever
  deixaria o link incompleto justo para quem está comparando.
- **Sem estados de falha.** Erro numa das densidades e "os dois períodos sem
  nenhuma ocorrência" agora são ditos, em vez de virarem um mapa vazio sem
  explicação.

## ADR-019 — Hospedagem no GitHub Pages, com `base` vindo do ambiente

**Contexto.** O app é estático (ADR-005: adapter-static, R$ 0). Pages é gratuito
em repositório público, publica pelo Actions e não pede cartão.

**Decisão.** Publicar no Pages. O `paths.base` sai de `BASE_PATH`, lido em
`vite.config.ts`, em vez de ficar escrito no código: site de **projeto** serve em
`usuario.github.io/<repo>/` e precisa de `/<repo>`; site de usuário e domínio
próprio servem na raiz e precisam de vazio. Um valor fixo estaria errado em
metade dos casos, e errar aqui derruba **todos** os assets de uma vez.

**O que isso custou em código.** Com `paths.base` configurado, o prerender passa
a falhar em qualquer link interno `/` puro — cinco existiam e viraram `{base}/`.
O erro é bom: falha no build em vez de falhar em produção.

**O que ficou pendente e não é do frontend.** A API responde só em HTTP; o Pages
serve só em HTTPS, e o navegador bloqueia *mixed content* antes de a requisição
sair. Não há contorno possível no cliente. Publicar antes de a API ter TLS coloca
no ar um app que desenha o mapa e não mostra dado. Medido, com as duas saídas de
`curl`, em [`deploy.md`](deploy.md).

**Rejeitado.** Vercel e Netlify resolveriam o HTTPS e o proxy sozinhos, mas
trocam um host burro e gratuito para sempre por uma conta com plano — e o
bloqueio real é da API, que continuaria em HTTP para qualquer outro cliente.
Consertar na origem serve o app inteiro; contornar no host serve só esta cópia.
