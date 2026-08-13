# Tarefas — O mapa

## Primeiro: a densidade quebrada

- [ ] `lib/query/density.ts` **sem** o gate `Boolean(params?.bbox)` (AC-2)
- [ ] Teste no seam da query: a requisição sai sem bbox (AC-1, AC-2)
- [ ] Confirmar que `cellForZoom` portado já satisfaz AC-3 antes de reescrever

## Casco do mapa

- [ ] `Map.svelte` — instância, montagem, desmontagem limpa
- [ ] Modo pontos + clustering, quebras 5/10 (AC-4)
- [ ] Modo densidade alimentado pelas células (AC-1)
- [ ] `Legend.svelte` lendo `lib/viz/colors.ts` (AC-5)
- [ ] `Popup.svelte` montado/desmontado no DOM do popup, sem vazamento
- [ ] Precedência URL > localStorage > default (AC-9) — confirmar `mapPrefs` portado
- [ ] Viewport restaurada do `localStorage` (AC-10)
- [ ] Busca de bairro + `flyTo` (AC-11)
- [ ] Foco externo dispara mesmo com coordenada repetida (AC-12)
- [ ] `prefers-reduced-motion` → sem animação de câmera (AC-13)
- [ ] Estado de erro próprio do mapa; resto da página sobrevive (AC-14)
- [ ] Filtro de tipo na requisição de pontos e densidade (AC-15)

## Coroplético (ADR-009)

- [ ] **Verificar arquivo e licença** do GeoJSON (data.rio / IPP) — antes de commitar
- [ ] Simplificar, medir peso, anotar no ledger do `roadmap.md`
- [ ] `lib/map/choropleth.ts` — normalização de nome + junção, puro
- [ ] Testes de junção, incluindo não-casados
- [ ] Pintura por degrau da rampa sequencial (AC-6)
- [ ] "Sem dado" distinguível de zero (AC-7)
- [ ] `import()` dinâmico; confirmar ausência no chunk de entrada (AC-8)
- [ ] Aposentar o centroide-por-média em favor do centroide do polígono; atualizar ledger

## Fechamento

- [ ] `npm run test` verde; `npm run check` limpo
- [ ] AC-13 e AC-14 marcados `not-tested` com motivo
- [ ] Verify pass: todo AC tem teste que rodou, passou e afirma o comportamento
- [ ] `roadmap.md`: remover o item do bug da densidade; atualizar o ledger
