/**
 * Regras puras da linha do tempo do mapa: percorrer o recorte **mês a mês**.
 *
 * Cada passo é uma janela `initialdate`/`finaldate` (yyyy-MM-dd) que o mapa usa
 * no lugar do período cheio. O componente
 * (`components/map/Timeline.svelte`) só liga isto a botões, a um `<input
 * type="range">` e a um temporizador — por isso o avanço, o fim da reprodução e
 * o intervalo curto/vazio são afirmáveis por teste sem DOM.
 *
 * O auto-play foi a **condição** da ADR-010 para a timeline voltar ao produto;
 * `nextIndex` é onde ele para sozinho no fim, e não numa condição escrita à mão
 * dentro do `setInterval`.
 */
import {
  addMonths,
  endOfMonth,
  format,
  isAfter,
  isBefore,
  startOfMonth,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface MonthStep {
  /** Primeiro dia do mês, yyyy-MM-dd (preso a `rangeStart`). */
  initialdate: string;
  /** Último dia do mês, yyyy-MM-dd, preso a `rangeEnd`. */
  finaldate: string;
  /** Rótulo legível em PT-BR, ex.: "agosto de 2026". */
  label: string;
}

const fmt = (d: Date) => format(d, 'yyyy-MM-dd');

/**
 * Constrói as janelas mensais que cobrem [rangeStart, rangeEnd] (inclusive).
 * Cada janela é presa aos limites do recorte. Devolve [] quando o intervalo é
 * aberto ou inválido. Teto de 120 meses como guarda contra laço desgovernado
 * (o piso do dataset é 2020, então 120 cobre o app inteiro até 2030).
 */
export function monthSteps(
  rangeStart: Date | undefined,
  rangeEnd: Date | undefined
): MonthStep[] {
  if (!rangeStart || !rangeEnd) return [];
  if (isAfter(rangeStart, rangeEnd)) return [];

  const steps: MonthStep[] = [];
  let cursor = startOfMonth(rangeStart);
  let guard = 0;

  while (!isAfter(cursor, rangeEnd) && guard < 120) {
    const monthStart = isBefore(cursor, rangeStart) ? rangeStart : cursor;
    const monthEndRaw = endOfMonth(cursor);
    const monthEnd = isAfter(monthEndRaw, rangeEnd) ? rangeEnd : monthEndRaw;
    steps.push({
      initialdate: fmt(monthStart),
      finaldate: fmt(monthEnd),
      label: format(cursor, "MMMM 'de' yyyy", { locale: ptBR }),
    });
    cursor = addMonths(cursor, 1);
    guard += 1;
  }

  return steps;
}

/**
 * Prende um índice a [0, total-1]. Devolve 0 quando não há passo nenhum — o
 * chamador ainda precisa checar `total` antes de indexar.
 *
 * Existe porque o recorte muda por baixo da timeline: trocar o período encurta
 * a lista, e um índice antigo apontaria para fora dela.
 */
export function clampIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), total - 1);
}

/**
 * Próximo passo do auto-play, ou **`null` quando não há próximo**.
 *
 * `null` é o sinal de "chegou ao fim" — é assim que a reprodução para sozinha
 * em vez de dar a volta em silêncio. Ciclar seria a alternativa óbvia e é
 * justamente o que se recusa: o leitor perderia a noção de onde a série começa.
 */
export function nextIndex(index: number, total: number): number | null {
  if (total <= 0) return null;
  const current = clampIndex(index, total);
  return current >= total - 1 ? null : current + 1;
}
