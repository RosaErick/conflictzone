<script lang="ts">
  /**
   * Grade de calendário do seletor de período (spec 03-datepicker).
   *
   * O componente **não decide** nada sobre datas: grade, limites, ordem e
   * rótulos vêm de `lib/data/dateRange.ts` (puro, testado). Aqui só existe
   * desenho e interação.
   *
   * Duas coisas justificam o tamanho deste arquivo:
   *
   * 1. **Mês/ano por listbox (AC-7).** Sem isso, um recorte de 2021 fica a 50+
   *    cliques de distância. É um dos dois buracos onde Melt UI entra (ADR-006).
   * 2. **Tabindex itinerante (AC-9).** 42 células por mês não podem ser 42
   *    paradas de Tab: uma única célula é focável e as setas movem o foco,
   *    virando de mês quando passa da borda.
   */
  import { tick, untrack } from 'svelte';
  import { Select } from 'melt/builders';
  import {
    MIN_DATE,
    MONTH_NAMES,
    WEEKDAY_NAMES_SHORT,
    clampDate,
    formatDateLong,
    formatMonthYear,
    getMaxDate,
    isInSelectedRange,
    isSameDay,
    monthGrid,
    yearOptions,
    type CalendarDay,
    type DateRangeValue
  } from '$lib/data/dateRange';

  interface Props {
    /** Recorte corrente — pinta extremos e faixa. */
    value: DateRangeValue;
    /** Primeiro mês visível (dia 1). Bindable: o pai reposiciona ao abrir. */
    viewDate: Date;
    min?: Date;
    max?: Date;
    /** Quantos meses lado a lado. */
    months?: number;
    /** Um dia foi escolhido (nunca é chamado para dia fora dos limites). */
    onPick: (date: Date) => void;
  }

  let {
    value,
    viewDate = $bindable(),
    min = MIN_DATE,
    max = getMaxDate(),
    months = 2,
    onPick
  }: Props = $props();

  /** Chave estável e local de um dia — nunca `toISOString` (é UTC). */
  function dayKey(date: Date): string {
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  }

  const firstAllowed = $derived(new Date(min.getFullYear(), min.getMonth(), 1));
  /**
   * Último mês que pode abrir a grade: recuado por `months - 1` para que o
   * último painel nunca seja um mês inteiro desabilitado. Com dois painéis e
   * teto em hoje, o mês corrente é sempre o painel da direita.
   */
  const lastAllowed = $derived(
    new Date(max.getFullYear(), max.getMonth() - (months - 1), 1)
  );

  function setView(year: number, month: number) {
    const first = new Date(year, month, 1);
    if (first < firstAllowed) viewDate = firstAllowed;
    else if (first > lastAllowed) viewDate = lastAllowed;
    else viewDate = first;
  }

  function shiftView(delta: number) {
    setView(viewDate.getFullYear(), viewDate.getMonth() + delta);
  }

  const canGoBack = $derived(viewDate > firstAllowed);
  const canGoForward = $derived(viewDate < lastAllowed);

  interface Panel {
    year: number;
    month: number;
    caption: string;
    weeks: CalendarDay[][];
  }

  const panels = $derived.by<Panel[]>(() =>
    Array.from({ length: months }, (_, i) => {
      const first = new Date(viewDate.getFullYear(), viewDate.getMonth() + i, 1);
      const year = first.getFullYear();
      const month = first.getMonth();
      const days = monthGrid(year, month, min, max);
      const weeks = Array.from({ length: days.length / 7 }, (_, w) =>
        days.slice(w * 7, w * 7 + 7)
      );
      return { year, month, caption: formatMonthYear(year, month), weeks };
    })
  );

  // --- Foco itinerante (AC-9) ---------------------------------------------

  let gridsEl = $state<HTMLElement | null>(null);
  // Valor inicial só — a partir daí o dia focado é estado do teclado.
  let focusedDay = $state(untrack(() => clampDate(value.start ?? viewDate, min, max)));

  /**
   * A célula que carrega `tabindex="0"`. Se o dia focado saiu da vista (o pai
   * mudou o recorte, por exemplo), cai no primeiro dia selecionável visível —
   * a grade nunca fica sem porta de entrada pelo teclado.
   */
  const focusTarget = $derived.by(() => {
    const visible = panels
      .flatMap((panel) => panel.weeks.flat())
      .filter((day) => day.inMonth && !day.disabled);
    const match = visible.find((day) => isSameDay(day.date, focusedDay));
    return (match ?? visible[0])?.date;
  });

  /** Traz `date` para dentro dos painéis visíveis, virando o mínimo de meses. */
  function ensureVisible(date: Date) {
    const first = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const lastPanel = new Date(viewDate.getFullYear(), viewDate.getMonth() + months - 1, 1);
    const lastDay = new Date(lastPanel.getFullYear(), lastPanel.getMonth() + 1, 0);
    if (date < first) setView(date.getFullYear(), date.getMonth());
    else if (date > lastDay) setView(date.getFullYear(), date.getMonth() - (months - 1));
  }

  async function moveFocus(next: Date) {
    const target = clampDate(next, min, max);
    focusedDay = target;
    ensureVisible(target);
    await tick();
    gridsEl?.querySelector<HTMLElement>(`[data-day="${dayKey(target)}"]`)?.focus();
  }

  function onGridKeydown(event: KeyboardEvent) {
    const from = focusedDay;
    const next = new Date(from.getFullYear(), from.getMonth(), from.getDate());

    switch (event.key) {
      case 'ArrowLeft':
        next.setDate(next.getDate() - 1);
        break;
      case 'ArrowRight':
        next.setDate(next.getDate() + 1);
        break;
      case 'ArrowUp':
        next.setDate(next.getDate() - 7);
        break;
      case 'ArrowDown':
        next.setDate(next.getDate() + 7);
        break;
      case 'PageUp':
        next.setMonth(next.getMonth() - (event.shiftKey ? 12 : 1));
        break;
      case 'PageDown':
        next.setMonth(next.getMonth() + (event.shiftKey ? 12 : 1));
        break;
      case 'Home':
        next.setDate(next.getDate() - next.getDay());
        break;
      case 'End':
        next.setDate(next.getDate() + (6 - next.getDay()));
        break;
      default:
        return;
    }

    event.preventDefault();
    void moveFocus(next);
  }

  function choose(day: CalendarDay) {
    if (day.disabled) return;
    focusedDay = day.date;
    onPick(day.date);
  }

  // --- Mês e ano por listbox (AC-7) ---------------------------------------

  // Só é oferecido o que pode virar mês de abertura da grade — assim a escolha
  // do usuário nunca é silenciosamente corrigida por `setView`.
  const years = $derived(yearOptions(firstAllowed, lastAllowed));

  const monthChoices = $derived(
    MONTH_NAMES.map((name, month) => ({ name, month })).filter(({ month }) => {
      const first = new Date(viewDate.getFullYear(), month, 1);
      return first >= firstAllowed && first <= lastAllowed;
    })
  );

  const monthSelect = new Select<number>({
    value: () => viewDate.getMonth(),
    onValueChange: (month) => {
      if (typeof month === 'number') setView(viewDate.getFullYear(), month);
    },
    sameWidth: false,
    floatingConfig: {
      computePosition: { placement: 'bottom-start', strategy: 'fixed' },
      offset: { mainAxis: 4 }
    }
  });

  const yearSelect = new Select<number>({
    value: () => viewDate.getFullYear(),
    onValueChange: (year) => {
      if (typeof year === 'number') setView(year, viewDate.getMonth());
    },
    sameWidth: false,
    floatingConfig: {
      computePosition: { placement: 'bottom-start', strategy: 'fixed' },
      offset: { mainAxis: 4 }
    }
  });

  const today = $derived(clampDate(max, min, max));
</script>

<div class="flex flex-col gap-3">
  <!-- Legenda: navegação de mês a mês (passo curto) + listbox (passo longo). -->
  <div class="flex items-center gap-2">
    <button
      type="button"
      class="nav"
      disabled={!canGoBack}
      aria-label="Mês anterior"
      onclick={() => shiftView(-1)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" class="h-3.5 w-3.5">
        <path
          d="M10 3 5 8l5 5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="square"
        />
      </svg>
    </button>

    <div class="flex flex-1 items-center gap-1.5">
      <button type="button" class="picker" {...monthSelect.trigger}>
        <span>{MONTH_NAMES[viewDate.getMonth()]}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true" class="h-3 w-3 opacity-60">
          <path
            d="m4 6 4 4 4-4"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="square"
          />
        </svg>
      </button>
      <div class="pop listbox" {...monthSelect.content}>
        {#each monthChoices as choice (choice.month)}
          <div class="option" {...monthSelect.getOption(choice.month, choice.name)}>
            {choice.name}
          </div>
        {/each}
      </div>

      <button type="button" class="picker figure font-mono" {...yearSelect.trigger}>
        <span>{viewDate.getFullYear()}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true" class="h-3 w-3 opacity-60">
          <path
            d="m4 6 4 4 4-4"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="square"
          />
        </svg>
      </button>
      <div class="pop listbox" {...yearSelect.content}>
        {#each years as year (year)}
          <div class="option figure font-mono" {...yearSelect.getOption(year, String(year))}>
            {year}
          </div>
        {/each}
      </div>
    </div>

    <button
      type="button"
      class="nav"
      disabled={!canGoForward}
      aria-label="Próximo mês"
      onclick={() => shiftView(1)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" class="h-3.5 w-3.5">
        <path
          d="m6 3 5 5-5 5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="square"
        />
      </svg>
    </button>
  </div>

  <!-- As setas movem o foco entre as células (AC-9); o evento sobe dos botões,
       então o ouvinte fica no contêiner e não em 42 elementos. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={gridsEl}
    class={months > 1 ? 'grid gap-x-6 gap-y-4 sm:grid-cols-2' : 'grid gap-y-4'}
    onkeydown={onGridKeydown}
  >
    {#each panels as panel (panel.year * 12 + panel.month)}
      <div>
        <p class="mb-2 text-center text-xs text-ink-muted dark:text-ink-muted-dark">
          {panel.caption}
        </p>
        <div role="grid" aria-label={panel.caption}>
          <div role="row" class="grid grid-cols-7">
            {#each WEEKDAY_NAMES_SHORT as label (label)}
              <span
                role="columnheader"
                class="py-1 text-center text-[0.6875rem] text-ink-faint dark:text-ink-faint-dark"
              >
                {label}
              </span>
            {/each}
          </div>
          {#each panel.weeks as week, w (w)}
            <div role="row" class="grid grid-cols-7">
              {#each week as day (dayKey(day.date))}
                {@const isStart = !!value.start && isSameDay(day.date, value.start)}
                {@const isEnd = !!value.end && isSameDay(day.date, value.end)}
                {@const isEdge = isStart || isEnd}
                <div role="gridcell" aria-selected={isEdge}>
                  {#if day.inMonth}
                    <button
                      type="button"
                      class="day figure font-mono"
                      class:edge={isEdge}
                      class:inside={!isEdge && isInSelectedRange(day.date, value)}
                      class:today={isSameDay(day.date, today)}
                      data-day={dayKey(day.date)}
                      disabled={day.disabled}
                      tabindex={focusTarget && isSameDay(day.date, focusTarget) ? 0 : -1}
                      aria-label={formatDateLong(day.date)}
                      aria-current={isSameDay(day.date, today) ? 'date' : undefined}
                      onclick={() => choose(day)}
                    >
                      {day.date.getDate()}
                    </button>
                  {:else}
                    <span class="day-empty" aria-hidden="true"></span>
                  {/if}
                </div>
              {/each}
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  /* Elemento de popover nativo: o UA centraliza com `inset: 0; margin: auto`.
     O Melt posiciona por `left/top` inline, então basta soltar o resto. */
  .pop {
    margin: 0;
    inset: auto;
  }

  .listbox {
    max-height: 15rem;
    overflow-y: auto;
    min-width: 8rem;
    padding: 0.25rem;
    border: 1px solid var(--color-rule);
    background: var(--color-surface);
    color: var(--color-ink);
    border-radius: var(--radius-sm);
  }

  :global(html[data-theme='dark']) .listbox {
    border-color: var(--color-rule-dark);
    background: var(--color-surface-dark);
    color: var(--color-ink-dark);
  }

  .option {
    padding: 0.25rem 0.5rem;
    cursor: pointer;
    border-radius: var(--radius-sm);
    font-size: 0.8125rem;
    line-height: 1.5;
  }

  .option[data-highlighted] {
    background: var(--color-surface-sunk);
  }

  :global(html[data-theme='dark']) .option[data-highlighted] {
    background: var(--color-surface-sunk-dark);
  }

  .option[aria-selected='true'] {
    color: var(--color-accent);
    font-weight: 600;
  }

  :global(html[data-theme='dark']) .option[aria-selected='true'] {
    color: var(--color-accent-dark);
  }

  .picker,
  .nav {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem 0.375rem;
    border: 1px solid var(--color-rule);
    border-radius: var(--radius-sm);
    background: transparent;
    color: inherit;
    font-size: 0.8125rem;
    line-height: 1.4;
    cursor: pointer;
  }

  :global(html[data-theme='dark']) .picker,
  :global(html[data-theme='dark']) .nav {
    border-color: var(--color-rule-dark);
  }

  .picker:hover:not(:disabled),
  .nav:hover:not(:disabled) {
    background: var(--color-surface-sunk);
  }

  :global(html[data-theme='dark']) .picker:hover:not(:disabled),
  :global(html[data-theme='dark']) .nav:hover:not(:disabled) {
    background: var(--color-surface-sunk-dark);
  }

  .nav:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .day,
  .day-empty {
    display: block;
    width: 100%;
    padding: 0.3125rem 0;
    font-size: 0.8125rem;
    line-height: 1.2;
    text-align: center;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: inherit;
  }

  .day {
    cursor: pointer;
  }

  .day:hover:not(:disabled) {
    background: var(--color-surface-sunk);
  }

  :global(html[data-theme='dark']) .day:hover:not(:disabled) {
    background: var(--color-surface-sunk-dark);
  }

  .day:disabled {
    color: var(--color-ink-faint);
    cursor: default;
    /* Cor nunca é o único indicador: o dia fora do dataset também é inerte. */
    text-decoration: line-through;
    text-decoration-thickness: 1px;
  }

  :global(html[data-theme='dark']) .day:disabled {
    color: var(--color-ink-faint-dark);
  }

  /* Faixa interna do recorte: região rebaixada, sem sombra nem gradiente. */
  .day.inside {
    background: var(--color-surface-sunk);
  }

  :global(html[data-theme='dark']) .day.inside {
    background: var(--color-surface-sunk-dark);
  }

  /* O acento tem um trabalho só: a seleção corrente (ADR-003). */
  .day.edge {
    background: var(--color-accent);
    color: #fcfcfb;
    font-weight: 600;
  }

  :global(html[data-theme='dark']) .day.edge {
    background: var(--color-accent-dark);
    color: #1a1a19;
  }

  /* Hoje é marcado por fio, não por cor — o acento já está ocupado. */
  .day.today:not(.edge) {
    box-shadow: inset 0 -1px 0 0 var(--color-rule-strong);
  }

  :global(html[data-theme='dark']) .day.today:not(.edge) {
    box-shadow: inset 0 -1px 0 0 var(--color-rule-strong-dark);
  }
</style>
