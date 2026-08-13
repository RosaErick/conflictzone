/**
 * Pure helpers for the map timeline (T2.5): stepping through monthly windows.
 *
 * The timeline lets the user step the map's density through one month at a time
 * within the active filter's date range, without auto-play (follow-up). Each
 * step yields an `initialdate`/`finaldate` pair (yyyy-MM-dd) for `/density/`.
 */
import {
  addMonths,
  endOfMonth,
  format,
  isAfter,
  isBefore,
  startOfMonth,
} from 'date-fns';

export interface MonthStep {
  /** First day of the month, yyyy-MM-dd. */
  initialdate: string;
  /** Last day of the month, yyyy-MM-dd, clamped to `rangeEnd`. */
  finaldate: string;
  /** Human label, e.g. "jun 2026". */
  label: string;
}

const fmt = (d: Date) => format(d, 'yyyy-MM-dd');

/**
 * Build the list of month windows spanning [rangeStart, rangeEnd] (inclusive).
 * Each window is clamped to the range bounds. Returns [] when the range is
 * open-ended or invalid. Capped at 120 months as a guard against a runaway loop.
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
      label: format(cursor, 'MMM yyyy'),
    });
    cursor = addMonths(cursor, 1);
    guard += 1;
  }

  return steps;
}
