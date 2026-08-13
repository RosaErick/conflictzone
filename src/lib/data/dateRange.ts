/**
 * Regras de data do seletor de período — puro (sem DOM, sem framework).
 *
 * Aqui mora **toda** a verdade sobre o que é um período válido: parse do texto
 * digitado, piso do dataset, teto em hoje, ordem início/fim e a tabela de
 * presets. O widget (`components/DateRange.svelte`, `components/Calendar.svelte`)
 * só liga isso a input e calendário — por isso AC-1…AC-6 e AC-8 são testáveis
 * sem jsdom.
 *
 * Duas armadilhas que este módulo evita de propósito:
 *
 * 1. **Fuso.** Nada aqui usa `new Date(string)`. Uma data do dataset é local; o
 *    construtor com string ISO parseia como UTC e desloca a ocorrência em um
 *    dia. `lib/data/heatmap.ts` já tinha resolvido isso montando a data a
 *    partir dos componentes (ano, mês, dia) — seguimos o mesmo caminho.
 * 2. **Granularidade.** Comparação de limite é **por dia**, não por instante.
 *    `getMaxDate()` devolve "agora" (com hora); comparar a hora faria "hoje"
 *    ser aceito de manhã e rejeitado à noite dependendo do lado.
 *
 * Piso e teto vêm de `lib/data/filters.ts` (`MIN_DATE`, `getMaxDate`), que já
 * era a fonte única no app React e continua sendo — não reimplementar.
 */
import { endOfYear, format, startOfDay, startOfYear, subDays, subYears } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { MIN_DATE, getMaxDate } from '$lib/data/filters';

export { MIN_DATE, getMaxDate };

/** Formato canônico de entrada e exibição (AC-8). */
export const DATE_FORMAT = 'dd/MM/yyyy';

/** Placeholder do campo — em PT-BR, não `mm/dd/yyyy`. */
export const DATE_PLACEHOLDER = 'dd/mm/aaaa';

export interface DateRangeValue {
  start: Date | undefined;
  end: Date | undefined;
}

// ---------------------------------------------------------------------------
// Comparação por dia
// ---------------------------------------------------------------------------

/** Ordinal do dia local (meia-noite), a unidade de comparação deste módulo. */
function dayNum(date: Date): number {
  return startOfDay(date).getTime();
}

/** Mesmo dia local? (ignora hora — duas datas do mesmo dia são a mesma data.) */
export function isSameDay(a: Date, b: Date): boolean {
  return dayNum(a) === dayNum(b);
}

/** `date` está dentro de [min, max], comparando por dia (AC-3, AC-4). */
export function isWithinBounds(
  date: Date,
  min: Date = MIN_DATE,
  max: Date = getMaxDate()
): boolean {
  const day = dayNum(date);
  return day >= dayNum(min) && day <= dayNum(max);
}

/**
 * Prende `date` ao intervalo [min, max] e normaliza para meia-noite local.
 *
 * É o caminho "presa ao piso" de AC-3/AC-4 — usado por preset e calendário,
 * onde rejeitar em silêncio seria pior do que corrigir.
 */
export function clampDate(date: Date, min: Date = MIN_DATE, max: Date = getMaxDate()): Date {
  if (dayNum(date) < dayNum(min)) return startOfDay(min);
  if (dayNum(date) > dayNum(max)) return startOfDay(max);
  return startOfDay(date);
}

// ---------------------------------------------------------------------------
// Entrada digitada
// ---------------------------------------------------------------------------

/**
 * Aplica a máscara `dd/mm/aaaa` sobre o que foi digitado (só dígitos contam).
 *
 * Não valida nada — máscara é apresentação. Quem decide se virou data é
 * `parseInput`.
 */
export function maskDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)];
  return parts.filter(Boolean).join('/');
}

/** Um campo só vira data quando tem os 8 dígitos — antes disso está em curso. */
export function isComplete(text: string): boolean {
  return text.replace(/\D/g, '').length === 8;
}

const INPUT_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/**
 * Parseia `dd/mm/aaaa` como data **local**, sem qualquer coerção.
 *
 * `new Date(2025, 1, 31)` rola silenciosamente para 03/03 — por isso o
 * round-trip: se o dia/mês/ano de volta não bate com o que foi digitado, a data
 * não existe e a entrada é inválida (AC-2).
 *
 * Não aplica piso nem teto: isso é `parseInput`.
 */
export function parseLocalDate(text: string): Date | null {
  const match = INPUT_PATTERN.exec(text.trim());
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

/**
 * Data digitada → `Date`, ou `null` quando não vira período.
 *
 * Rejeita (não prende) fora dos limites: no campo de texto, corrigir a data
 * embaixo de quem está digitando é pior do que sinalizar. Preset e calendário
 * usam `clampDate`.
 */
export function parseInput(
  text: string,
  min: Date = MIN_DATE,
  max: Date = getMaxDate()
): Date | null {
  const parsed = parseLocalDate(text);
  if (!parsed) return null;
  return isWithinBounds(parsed, min, max) ? parsed : null;
}

/**
 * O campo deve sinalizar erro? (AC-2)
 *
 * Campo vazio nunca é erro — é "sem limite deste lado". Campo incompleto também
 * não, enquanto se digita; só o texto completo e não-parseável acusa.
 */
export function isInvalidInput(
  text: string,
  min: Date = MIN_DATE,
  max: Date = getMaxDate()
): boolean {
  if (text.length === 0) return false;
  if (!isComplete(text)) return false;
  return parseInput(text, min, max) === null;
}

// ---------------------------------------------------------------------------
// Intervalo
// ---------------------------------------------------------------------------

/** Troca início e fim quando vierem invertidos — nunca existe estado invertido (AC-5). */
export function orderRange(range: DateRangeValue): DateRangeValue {
  const { start, end } = range;
  if (start && end && start.getTime() > end.getTime()) {
    return { start: end, end: start };
  }
  return { start, end };
}

/** Prende os dois lados a [min, max] e garante a ordem (AC-3, AC-4, AC-5). */
export function normalizeRange(
  range: DateRangeValue,
  min: Date = MIN_DATE,
  max: Date = getMaxDate()
): DateRangeValue {
  return orderRange({
    start: range.start ? clampDate(range.start, min, max) : undefined,
    end: range.end ? clampDate(range.end, min, max) : undefined
  });
}

// ---------------------------------------------------------------------------
// Presets (AC-6)
// ---------------------------------------------------------------------------

export interface DatePreset {
  /** Id estável — vai para o `data-preset`, não muda com o rótulo. */
  id: string;
  label: string;
  /** Intervalo bruto para "hoje"; piso e teto são aplicados por `applyPreset`. */
  resolve(today: Date): { start: Date; end: Date };
}

/**
 * Tabela de dados, não cadeia de `if`s: AC-6 itera esta lista, então um preset
 * novo entra já coberto pelo teste. Contagens são **inclusivas** — "últimos 7
 * dias" é hoje e os 6 anteriores.
 */
export const PRESETS: readonly DatePreset[] = [
  {
    id: '7d',
    label: 'Últimos 7 dias',
    resolve: (today) => ({ start: subDays(startOfDay(today), 6), end: startOfDay(today) })
  },
  {
    id: '30d',
    label: 'Últimos 30 dias',
    resolve: (today) => ({ start: subDays(startOfDay(today), 29), end: startOfDay(today) })
  },
  {
    id: '90d',
    label: 'Últimos 90 dias',
    resolve: (today) => ({ start: subDays(startOfDay(today), 89), end: startOfDay(today) })
  },
  {
    id: 'ytd',
    label: 'Este ano',
    resolve: (today) => ({ start: startOfYear(today), end: startOfDay(today) })
  },
  {
    id: 'lastYear',
    label: 'Ano passado',
    resolve: (today) => ({
      start: startOfYear(subYears(today, 1)),
      end: endOfYear(subYears(today, 1))
    })
  },
  {
    id: 'since2020',
    label: 'Desde 2020',
    resolve: (today) => ({ start: MIN_DATE, end: startOfDay(today) })
  }
] as const;

/** Resolve um preset e já aplica piso, teto e ordem. */
export function applyPreset(
  preset: DatePreset,
  today: Date = getMaxDate(),
  min: Date = MIN_DATE,
  max: Date = today
): DateRangeValue {
  return normalizeRange(preset.resolve(today), min, max);
}

// ---------------------------------------------------------------------------
// Formatação PT-BR (AC-8)
// ---------------------------------------------------------------------------

/** `dd/MM/yyyy` — o que vai no campo de texto. */
export function formatDate(date: Date): string {
  return format(date, DATE_FORMAT);
}

/** `dd/MM/yy` — o rótulo curto do gatilho, onde os dois limites competem por espaço. */
export function formatDateShort(date: Date): string {
  return format(date, 'dd/MM/yy');
}

/** `03 mai 2025` — mês por nome, para o rodapé confirmar o que foi entendido. */
export function formatDateLong(date: Date): string {
  return format(date, 'dd MMM yyyy', { locale: ptBR });
}

/** Nomes de mês em PT-BR, índice 0 = janeiro (mesma base de `Date.getMonth`). */
export const MONTH_NAMES: readonly string[] = Array.from({ length: 12 }, (_, month) =>
  format(new Date(2021, month, 1), 'MMMM', { locale: ptBR })
);

/**
 * Abreviações de dia da semana, índice 0 = domingo (base de `Date.getDay`).
 *
 * Literal, e não `format(..., 'EEEEEE')`: o dado de locale do date-fns devolve
 * `sab` sem acento. Estes são os mesmos rótulos do `heatmap.ts`, minúsculos
 * porque aqui são cabeçalho de coluna, não série.
 */
export const WEEKDAY_NAMES_SHORT: readonly string[] = [
  'dom',
  'seg',
  'ter',
  'qua',
  'qui',
  'sex',
  'sáb'
] as const;

/** `janeiro de 2025` — legenda do mês no calendário. */
export function formatMonthYear(year: number, month: number): string {
  return `${MONTH_NAMES[month]} de ${year}`;
}

/** Rótulo do gatilho: o recorte corrente, ou o convite quando não há nenhum. */
export function formatRangeLabel(range: DateRangeValue): string {
  const { start, end } = range;
  if (start && end) return `${formatDateShort(start)} – ${formatDateShort(end)}`;
  if (start) return formatDate(start);
  if (end) return `até ${formatDate(end)}`;
  return 'Período';
}

/** Resumo do rodapé: confirma em texto o que o calendário mostra em grade. */
export function formatRangeSummary(range: DateRangeValue): string {
  const { start, end } = range;
  if (start && end) return `${formatDateLong(start)} – ${formatDateLong(end)}`;
  if (start) return 'Selecione a data final';
  if (end) return 'Selecione a data inicial';
  return 'Nenhum período selecionado';
}

// ---------------------------------------------------------------------------
// Grade do calendário
// ---------------------------------------------------------------------------

export interface CalendarDay {
  date: Date;
  /** Pertence ao mês exibido? (falso nas bordas herdadas do mês vizinho) */
  inMonth: boolean;
  /** Fora de [min, max] — não selecionável. */
  disabled: boolean;
}

/** Seis semanas fixas × 7 dias: a altura da grade não muda de mês para mês. */
const GRID_CELLS = 42;

/**
 * Grade de um mês, começando no domingo (convenção PT-BR), sempre com 42
 * células. Puro — a grade é dado, o componente só desenha.
 */
export function monthGrid(
  year: number,
  month: number,
  min: Date = MIN_DATE,
  max: Date = getMaxDate()
): CalendarDay[] {
  const firstOfMonth = new Date(year, month, 1);
  // Dia 1 menos o índice do dia da semana cai no domingo anterior (ou no
  // próprio dia 1). O construtor aceita zero e negativo e rola para trás.
  const gridStartDay = 1 - firstOfMonth.getDay();

  return Array.from({ length: GRID_CELLS }, (_, i) => {
    const date = new Date(year, month, gridStartDay + i);
    return {
      date,
      inMonth: date.getMonth() === month && date.getFullYear() === year,
      disabled: !isWithinBounds(date, min, max)
    };
  });
}

/** Anos oferecidos no seletor — do piso ao teto, sem passo a passo (AC-7). */
export function yearOptions(min: Date = MIN_DATE, max: Date = getMaxDate()): number[] {
  const first = min.getFullYear();
  const last = max.getFullYear();
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
}

/**
 * Mês visível inicial: o início do recorte se houver, senão o mês anterior ao
 * teto — assim a grade de dois meses termina no mês corrente.
 */
export function initialViewDate(
  range: DateRangeValue,
  min: Date = MIN_DATE,
  max: Date = getMaxDate()
): Date {
  const anchor = range.start ?? new Date(max.getFullYear(), max.getMonth() - 1, 1);
  const clamped = clampDate(anchor, min, max);
  return new Date(clamped.getFullYear(), clamped.getMonth(), 1);
}

/** `date` está entre os limites do recorte (inclusive)? Para pintar a faixa. */
export function isInSelectedRange(date: Date, range: DateRangeValue): boolean {
  const { start, end } = range;
  if (!start || !end) return false;
  const day = dayNum(date);
  return day >= dayNum(start) && day <= dayNum(end);
}
