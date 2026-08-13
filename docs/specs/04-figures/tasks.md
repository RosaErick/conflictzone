# Tarefas — As figuras

- [ ] Verificar a API de action/attach do Svelte 5.56 instalado (não presumir)
- [ ] `lib/viz/plot.ts`: action de montagem + defaults de tema lidos de `colors.ts`
- [ ] Recriar o plot na troca de tema (Plot não lê CSS var de forma confiável)
- [ ] `FigureState.svelte`: loading/erro/stale/vazio, altura fixa (AC-10, AC-11)
- [ ] `lib/query/figures.ts`: timeseries, by-neighborhood, by-type com fallback
      client-side em erro
- [ ] `Trend.svelte` — três painéis, escalas y independentes, eixo x só embaixo
      (AC-1, AC-2, AC-3)
- [ ] Granularidade derivada do intervalo (AC-5)
- [ ] `Neighborhoods.svelte` — barras horizontais, série única, cor não segue rank
      (AC-3, AC-4)
- [ ] `Types.svelte` — clique alterna o tipo no filtro global e na URL (AC-8)
- [ ] `HourWeekday.svelte` — CSS grid 7×24 reusando `aggregateHourWeekday` e
      `heatmapCellColor`; legenda chama a **mesma** função (AC-6)
- [ ] Nota visível de amostra vs. total na hora × dia (AC-7)
- [ ] Camada de hover com valor e rótulo em toda figura (AC-9)
- [ ] Alternativa não visual dos mesmos números (AC-12)
- [ ] Rótulos numéricos tabulares (AC-13)
- [ ] `npm run test` verde; `npm run check` limpo
- [ ] Verify pass; `not-tested` com motivo onde for verificação visual
