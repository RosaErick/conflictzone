/**
 * Temporal heatmap aggregation (T9.1) — hour-of-day × day-of-week.
 *
 * Builds a 7×24 grid (rows = weekday, columns = hour) counting how many
 * incidents fall in each (weekday, hour) bucket, from the already-loaded
 * occurrences. Pure (no React/DOM): each `Incident` carries `date` (yyyy-MM-dd)
 * and `time` (HH:mm), which is all we need to bucket it.
 *
 * Caps at the same `take=2000` ceiling as the other client-side aggregations
 * (regions, map clustering) — this reads the capped occurrences fetch, not the
 * whole dataset. Registered as a deliberate shortcut in docs/roadmap.md.
 */
import type { Incident } from "$lib/data/ui-types";

/** Weekday index 0..6, Sunday-first (matches JS `Date.getDay`). */
export const WEEKDAY_LABELS = [
  "Dom",
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
] as const;

export const HOURS = Array.from({ length: 24 }, (_, h) => h);

export interface HeatmapResult {
  /** grid[weekday][hour] = incident count. weekday 0 = Sunday. */
  grid: number[][];
  /** Highest single-cell count (0 when empty); used to scale the color ramp. */
  max: number;
  /** Total incidents bucketed (some may be dropped if date/time are unparsable). */
  total: number;
}

/** Parse the hour (0..23) from an "HH:mm" string; null when unparsable. */
function parseHour(time: string): number | null {
  if (!time) return null;
  const hour = Number.parseInt(time.split(":")[0], 10);
  if (Number.isNaN(hour) || hour < 0 || hour > 23) return null;
  return hour;
}

/** Parse the weekday (0=Sun..6=Sat) from a "yyyy-MM-dd" string; null if invalid. */
function parseWeekday(date: string): number | null {
  if (!date) return null;
  // Build the date in local time from the y-m-d parts to avoid the UTC shift
  // that `new Date("yyyy-MM-dd")` applies (it parses as UTC midnight).
  const [y, m, d] = date.split("-").map((part) => Number.parseInt(part, 10));
  if ([y, m, d].some((n) => Number.isNaN(n))) return null;
  const parsed = new Date(y, m - 1, d);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getDay();
}

/**
 * Aggregate incidents into a 7×24 (weekday × hour) count grid.
 * Incidents whose date or time can't be parsed are skipped (not counted).
 */
export function aggregateHourWeekday(incidents: Incident[]): HeatmapResult {
  // Pre-fill the 7×24 grid with zeros so every cell renders (even empty ones).
  const grid: number[][] = WEEKDAY_LABELS.map(() => HOURS.map(() => 0));
  let max = 0;
  let total = 0;

  for (const incident of incidents) {
    const hour = parseHour(incident.time);
    const weekday = parseWeekday(incident.date);
    if (hour === null || weekday === null) continue;

    const next = (grid[weekday][hour] += 1);
    if (next > max) max = next;
    total += 1;
  }

  return { grid, max, total };
}
