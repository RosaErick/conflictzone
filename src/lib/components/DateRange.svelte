<script lang="ts">
  /**
   * Seletor de período (spec 03-datepicker) — paridade com o `DateRangePicker`
   * do React, reconstruído sobre primitivo nativo + Melt UI (ADR-006).
   *
   * O período é o controle mais consequente do app: é ele que define o recorte
   * que o lede afirma. Por isso **nenhuma regra de data mora aqui** — parse,
   * piso, teto, ordem e presets estão em `lib/data/dateRange.ts`, puros e
   * testados (AC-1…AC-6, AC-8). Este arquivo só é campo, popover e calendário.
   *
   * O campo é `<input>` nativo com máscara, não `<input type="date">`: o widget
   * nativo não deixa controlar a máscara, o formato varia por navegador/locale
   * e piso/teto do dataset não se expressam com a clareza que este app precisa.
   * Decisão registrada no plano — não re-litigar. Gatilho de reversão: se a
   * máscara à mão virar fonte de bug de borda, `type="date"` com validação por
   * fora é o fallback.
   */
  import { untrack } from 'svelte';
  import { mergeAttrs } from 'melt';
  import { Popover } from 'melt/builders';
  import Calendar from './Calendar.svelte';
  import { STATUS } from '$lib/viz/colors';
  import {
    DATE_PLACEHOLDER,
    MIN_DATE,
    PRESETS,
    applyPreset,
    formatDate,
    formatRangeLabel,
    formatRangeSummary,
    getMaxDate,
    initialViewDate,
    isComplete,
    isInvalidInput,
    maskDateInput,
    orderRange,
    parseInput,
    type DateRangeValue
  } from '$lib/data/dateRange';

  interface Props {
    value: DateRangeValue;
    onChange: (range: DateRangeValue) => void;
    /** Piso do dataset. Padrão: 2020-01-01. */
    min?: Date;
    /** Teto. Padrão: hoje. */
    max?: Date;
    class?: string;
  }

  let {
    value,
    onChange,
    min = MIN_DATE,
    max = getMaxDate(),
    class: className = ''
  }: Props = $props();

  let open = $state(false);
  // Valor inicial só: o mês visível passa a ser estado próprio do widget, e é
  // reposicionado a cada abertura.
  let viewDate = $state(untrack(() => initialViewDate(value, min, max)));

  const popover = new Popover({
    open: () => open,
    onOpenChange: (next) => {
      open = next;
      // Reabrir sempre mostra o recorte corrente, não onde se parou da última vez.
      if (next) viewDate = initialViewDate(value, min, max);
    },
    floatingConfig: {
      computePosition: { placement: 'bottom-start', strategy: 'fixed' },
      offset: { mainAxis: 6 }
    }
  });

  // --- Campos digitáveis ---------------------------------------------------

  // Espelham a seleção. Derivar a string (e não o `Date`) mantém a identidade
  // estável: um pai que recrie o objeto do recorte a cada render não apaga o
  // que está sendo digitado.
  const startMirror = $derived(value.start ? formatDate(value.start) : '');
  const endMirror = $derived(value.end ? formatDate(value.end) : '');

  let startText = $state(untrack(() => startMirror));
  let endText = $state(untrack(() => endMirror));

  $effect(() => {
    startText = startMirror;
  });
  $effect(() => {
    endText = endMirror;
  });

  const startInvalid = $derived(isInvalidInput(startText, min, max));
  const endInvalid = $derived(isInvalidInput(endText, min, max));

  function emit(next: DateRangeValue) {
    onChange(orderRange(next));
  }

  /** Texto → período. Entrada que não vira data não mexe no período (AC-2). */
  function commit(side: 'start' | 'end', text: string) {
    if (text.length === 0) {
      // Campo esvaziado é "sem limite deste lado" — intenção explícita.
      emit(side === 'start' ? { start: undefined, end: value.end } : { start: value.start, end: undefined });
      return;
    }
    const parsed = parseInput(text, min, max);
    if (!parsed) return;
    emit(side === 'start' ? { start: parsed, end: value.end } : { start: value.start, end: parsed });
  }

  /**
   * Reformata no fim do campo e na entrada completa — **nunca** no meio da
   * digitação, que é onde reescrever o valor faz o cursor pular para o fim.
   */
  function handleInput(event: Event & { currentTarget: HTMLInputElement }, side: 'start' | 'end') {
    const el = event.currentTarget;
    const raw = el.value;
    const caretAtEnd = el.selectionStart === raw.length;
    const wasComplete = isComplete(side === 'start' ? startText : endText);
    const nowComplete = isComplete(raw);

    const next = caretAtEnd || (!wasComplete && nowComplete) ? maskDateInput(raw) : raw;
    if (next !== raw) el.value = next;

    if (side === 'start') startText = next;
    else endText = next;

    if (isComplete(next)) commit(side, next);
  }

  function handleBlur(event: FocusEvent & { currentTarget: HTMLInputElement }, side: 'start' | 'end') {
    const el = event.currentTarget;
    const masked = maskDateInput(el.value);
    el.value = masked;
    if (side === 'start') startText = masked;
    else endText = masked;
    commit(side, masked);
  }

  // --- Calendário e presets ------------------------------------------------

  /** Primeiro clique abre um recorte novo; o segundo fecha (AC-5 ordena). */
  function pickDay(date: Date) {
    if (!value.start || value.end) {
      onChange({ start: date, end: undefined });
      return;
    }
    emit({ start: value.start, end: date });
  }

  function choosePreset(preset: (typeof PRESETS)[number]) {
    onChange(applyPreset(preset, max, min, max));
  }

  function clear() {
    onChange({ start: undefined, end: undefined });
  }

  const hasSelection = $derived(!!value.start || !!value.end);
  const summary = $derived(formatRangeSummary(value));
  const triggerLabel = $derived(formatRangeLabel(value));
</script>

<button
  type="button"
  class="trigger {className}"
  class:selected={hasSelection}
  aria-label="Período: {summary}"
  {...popover.trigger}
>
  <svg viewBox="0 0 16 16" aria-hidden="true" class="h-3.5 w-3.5">
    <rect x="2" y="3" width="12" height="11" fill="none" stroke="currentColor" stroke-width="1.2" />
    <path d="M2 6.5h12M5.5 2v2.5M10.5 2v2.5" stroke="currentColor" stroke-width="1.2" />
  </svg>
  <span class="figure font-mono">{triggerLabel}</span>
</button>

<!-- O Melt já usa `style` no conteúdo (variáveis de posicionamento): `mergeAttrs`
     junta as duas declarações em vez de uma sobrescrever a outra. -->
<div
  class="pop panel-pop"
  aria-label="Seletor de período"
  {...mergeAttrs(popover.content, {
    style: `--invalid: ${STATUS.light.error}; --invalid-dark: ${STATUS.dark.error}`
  })}
>
  <!-- Entrada digitada: o caminho rápido de quem sabe a data exata. -->
  <div class="row fields">
    <div class="field">
      <label for="date-range-start">Início</label>
      <input
        id="date-range-start"
        class="figure font-mono"
        inputmode="numeric"
        autocomplete="off"
        maxlength="10"
        placeholder={DATE_PLACEHOLDER}
        value={startText}
        aria-invalid={startInvalid}
        aria-describedby={startInvalid ? 'date-range-start-error' : undefined}
        oninput={(e) => handleInput(e, 'start')}
        onblur={(e) => handleBlur(e, 'start')}
      />
    </div>
    <span class="dash" aria-hidden="true">–</span>
    <div class="field">
      <label for="date-range-end">Fim</label>
      <input
        id="date-range-end"
        class="figure font-mono"
        inputmode="numeric"
        autocomplete="off"
        maxlength="10"
        placeholder={DATE_PLACEHOLDER}
        value={endText}
        aria-invalid={endInvalid}
        aria-describedby={endInvalid ? 'date-range-end-error' : undefined}
        oninput={(e) => handleInput(e, 'end')}
        onblur={(e) => handleBlur(e, 'end')}
      />
    </div>
  </div>

  {#if startInvalid || endInvalid}
    <!-- Cor nunca é o único indicador: a data recusada é dita em texto. -->
    <p
      class="row error"
      id={startInvalid ? 'date-range-start-error' : 'date-range-end-error'}
      role="status"
    >
      Data inválida ou fora do período com dados (01/01/2020 até hoje). O recorte
      não mudou.
    </p>
  {/if}

  <div class="row body">
    <div class="presets">
      {#each PRESETS as preset (preset.id)}
        <button type="button" class="preset" data-preset={preset.id} onclick={() => choosePreset(preset)}>
          {preset.label}
        </button>
      {/each}
    </div>

    <div class="calendar">
      <Calendar {value} bind:viewDate {min} {max} onPick={pickDay} />
    </div>
  </div>

  <div class="row footer">
    <span class="summary">{summary}</span>
    <span class="actions">
      <button type="button" class="ghost" disabled={!hasSelection} onclick={clear}>Limpar</button>
      <button type="button" class="apply" onclick={() => (open = false)}>Aplicar</button>
    </span>
  </div>
</div>

<style>
  /* Popover nativo: o UA centraliza com `inset: 0; margin: auto`; o Melt
     posiciona por `left/top` inline, então basta soltar o resto. */
  .pop {
    margin: 0;
    inset: auto;
  }

  .panel-pop {
    border: 1px solid var(--color-rule);
    background: var(--color-surface);
    color: var(--color-ink);
    border-radius: var(--radius-sm);
    max-width: min(44rem, calc(100vw - 1.5rem));
  }

  :global(html[data-theme='dark']) .panel-pop {
    border-color: var(--color-rule-dark);
    background: var(--color-surface-dark);
    color: var(--color-ink-dark);
  }

  /* Regiões separadas por fio de 1px e espaço — sem card flutuante (ADR-003). */
  .row + .row {
    border-top: 1px solid var(--color-rule);
  }

  :global(html[data-theme='dark']) .row + .row {
    border-top-color: var(--color-rule-dark);
  }

  .fields {
    display: flex;
    align-items: flex-end;
    gap: 0.5rem;
    padding: 0.75rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .field label {
    font-size: 0.6875rem;
    color: var(--color-ink-muted);
  }

  :global(html[data-theme='dark']) .field label {
    color: var(--color-ink-muted-dark);
  }

  .field input {
    /* Tabular + largura fixa: o campo não muda de largura enquanto se digita. */
    width: 7.5rem;
    padding: 0.25rem 0.375rem;
    border: 1px solid var(--color-rule-strong);
    border-radius: var(--radius-sm);
    background: transparent;
    color: inherit;
    font-size: 0.8125rem;
    line-height: 1.4;
  }

  :global(html[data-theme='dark']) .field input {
    border-color: var(--color-rule-strong-dark);
  }

  .field input[aria-invalid='true'] {
    border-color: var(--invalid);
  }

  :global(html[data-theme='dark']) .field input[aria-invalid='true'] {
    border-color: var(--invalid-dark);
  }

  .dash {
    padding-bottom: 0.375rem;
    color: var(--color-ink-faint);
  }

  .error {
    padding: 0.5rem 0.75rem;
    font-size: 0.75rem;
    color: var(--invalid);
  }

  :global(html[data-theme='dark']) .error {
    color: var(--invalid-dark);
  }

  .body {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
  }

  .presets {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    padding: 0.5rem;
    border-right: 1px solid var(--color-rule);
    min-width: 9.5rem;
  }

  :global(html[data-theme='dark']) .presets {
    border-right-color: var(--color-rule-dark);
  }

  .calendar {
    padding: 0.75rem;
  }

  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.625rem 0.75rem;
  }

  .summary {
    font-size: 0.75rem;
    color: var(--color-ink-muted);
  }

  :global(html[data-theme='dark']) .summary {
    color: var(--color-ink-muted-dark);
  }

  .actions {
    display: inline-flex;
    gap: 0.375rem;
  }

  .trigger,
  .preset,
  .ghost,
  .apply {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.3125rem 0.625rem;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    color: inherit;
    font-family: inherit;
    font-size: 0.8125rem;
    line-height: 1.4;
    cursor: pointer;
  }

  .trigger {
    border-color: var(--color-rule-strong);
  }

  :global(html[data-theme='dark']) .trigger {
    border-color: var(--color-rule-strong-dark);
  }

  /* O acento tem um trabalho só: dizer que há uma seleção corrente. */
  .trigger.selected {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  :global(html[data-theme='dark']) .trigger.selected {
    border-color: var(--color-accent-dark);
    color: var(--color-accent-dark);
  }

  .preset {
    justify-content: flex-start;
    width: 100%;
  }

  .trigger:hover,
  .preset:hover,
  .ghost:hover:not(:disabled) {
    background: var(--color-surface-sunk);
  }

  :global(html[data-theme='dark']) .trigger:hover,
  :global(html[data-theme='dark']) .preset:hover,
  :global(html[data-theme='dark']) .ghost:hover:not(:disabled) {
    background: var(--color-surface-sunk-dark);
  }

  .ghost {
    color: var(--color-ink-muted);
  }

  :global(html[data-theme='dark']) .ghost {
    color: var(--color-ink-muted-dark);
  }

  .ghost:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .apply {
    border-color: var(--color-rule-strong);
    font-weight: 600;
  }

  :global(html[data-theme='dark']) .apply {
    border-color: var(--color-rule-strong-dark);
  }
</style>
