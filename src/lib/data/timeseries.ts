/**
 * Trend-chart helpers for the *server-side* time series.
 *
 * The backend (`/occurrences/timeseries/`) groups by day/week/month over the
 * whole dataset, so the chart no longer depends on a capped `take` and matches
 * the stat cards. "Ano" is not a server granularity — we aggregate the monthly
 * series into years on the client so the option survives.
 */
import { parseISO, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { TimeseriesGranularity, TimeseriesItem } from "$lib/data/api-types";

// UI granularity adds "year" on top of the server's day/week/month.
export type Granularity = TimeseriesGranularity | "year";

export const granularityOptions: { value: Granularity; label: string }[] = [
  { value: "day", label: "Dia" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
  { value: "year", label: "Ano" },
];

/** Word used in the chart subtitle ("... por dia"). */
export const granularityNoun: Record<Granularity, string> = {
  day: "dia",
  week: "semana",
  month: "mês",
  year: "ano",
};

/**
 * Map a UI granularity to the server granularity to request. "year" is fetched
 * as monthly data and rolled up client-side.
 */
export function serverGranularity(g: Granularity): TimeseriesGranularity {
  return g === "year" ? "month" : g;
}

export interface TrendPoint {
  key: string; // sortable bucket key (e.g. "2024-05-13")
  label: string; // axis label (e.g. "13/05")
  incidents: number;
  fatalities: number;
  injuries: number;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Human-readable axis label for a bucket's start date at a given granularity. */
function labelFor(date: Date, granularity: Granularity): string {
  switch (granularity) {
    case "day":
    case "week":
      return format(date, "dd/MM");
    case "month":
      return capitalize(format(date, "MMM/yy", { locale: ptBR }));
    case "year":
      return format(date, "yyyy");
  }
}

/**
 * Turn the server time series into chart points. For "year", the server returns
 * monthly buckets and we sum them per calendar year on the client.
 */
export function toTrendPoints(
  items: TimeseriesItem[],
  granularity: Granularity
): TrendPoint[] {
  if (granularity === "year") {
    const byYear = new Map<string, TrendPoint>();
    for (const item of items) {
      const date = parseISO(item.period);
      if (Number.isNaN(date.getTime())) continue;
      const key = format(date, "yyyy");
      let point = byYear.get(key);
      if (!point) {
        point = { key, label: key, incidents: 0, fatalities: 0, injuries: 0 };
        byYear.set(key, point);
      }
      point.incidents += item.incidents;
      point.fatalities += item.fatalities;
      point.injuries += item.injuries;
    }
    return Array.from(byYear.values()).sort((a, b) => a.key.localeCompare(b.key));
  }

  return items
    .map((item) => {
      const date = parseISO(item.period);
      const valid = !Number.isNaN(date.getTime());
      return {
        key: item.period,
        label: valid ? labelFor(date, granularity) : item.period,
        incidents: item.incidents,
        fatalities: item.fatalities,
        injuries: item.injuries,
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}
