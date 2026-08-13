# Plano — O lede computado

## Abordagem

Uma função pura + um componente burro. Toda a decisão editorial (o que afirmar,
quando calar) vive na função; o componente só renderiza o que recebeu ou nada.

Isso é o que torna os 11 critérios testáveis sem DOM — mesma disciplina que
deixou 76 testes portarem do React sem tocar em lógica.

```
stats + prevStats + byNeighborhood + DataState
        │
        ▼
  buildLede()  ← lib/data/lede.ts   (puro, testado, os pisos vivem aqui)
        │
        ▼
   Lede | null
        │
        ▼
   <Lede />    ← componente; null ⇒ não renderiza nada
```

## Arquivos

| Arquivo | O quê |
|---|---|
| `src/lib/data/lede.ts` | `buildLede()`, os pisos, o tipo `Lede` |
| `src/lib/data/lede.test.ts` | AC-1 … AC-10, nome do teste começa com o id |
| `src/lib/components/Lede.svelte` | renderiza as partes; sem lógica |

## Formato do retorno

Devolver **partes**, não string montada. O componente decide ênfase tipográfica
(o número em serifa maior, o bairro em destaque) e não dá para fazer isso com uma
string pronta. Também evita concatenação com gramática errada.

```ts
type Lede = {
  magnitude: { count: number; periodLabel: string };
  variation: { percent: number; direction: 'acima' | 'abaixo' } | null;
  concentration: { neighborhood: string; share: number } | null;
  empty: boolean;   // AC-9
};
```

`null` no lugar do objeto inteiro = silêncio total (AC-7, AC-8). `null` nos
campos = aquela cláusula se cala (AC-3, AC-4, AC-6, AC-10). Duas formas de
silêncio diferentes, porque são decisões diferentes.

## Pisos, num lugar só

```ts
const MIN_INCIDENTS_FOR_TREND = 30;      // AC-3
const MIN_TOP_SHARE = 0.05;              // AC-5 / AC-6
const MIN_TOP_COUNT = 10;                // AC-5
```

Constantes exportadas e nomeadas, não literais espalhados — os testes referenciam
elas, e quando alguém quiser afrouxar um piso vai ter que fazer isso à vista.

## Riscos

| Risco | Mitigação |
|---|---|
| Fonte de número errada (fetch capado em vez do dataset inteiro) | `buildLede` recebe stats já resolvidos; nunca recebe `Incident[]`. A assinatura impede o erro. |
| Piso afrouxado depois "só pra aparecer mais" | Constantes nomeadas + AC-3/AC-6 falham se mexerem |
| Frase gramaticalmente errada em PT-BR nos casos de borda (1 ocorrência) | Componente trata singular/plural; AC-1 cobre a contagem, o plural é revisão visual |
| Lede pisca ao trocar filtro | `keepPreviousData` no svelte-query, como a tabela já fazia no React |

## Ordem

O lede depende do casco (`00-shell`) para ter onde ser renderizado, mas
`buildLede` **não depende de nada** — é pura. Dá para escrever e testar a função
inteira antes do casco existir. Comece por ela.
