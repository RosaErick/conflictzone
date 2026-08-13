/**
 * Breakdown of incidents by neighborhood (sub-region) within the searched city.
 *
 * The API is scoped to Rio de Janeiro, so a "by city" chart would show a single
 * bar. Aggregating by neighborhood instead gives a meaningful regional view of
 * where incidents concentrate inside Rio.
 */
import type { Incident, RegionData } from "$lib/data/ui-types";
import type { NeighborhoodDataItem } from "$lib/data/api-types";

const REGION_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

const OUTROS_COLOR = "hsl(var(--muted-foreground))";

/**
 * Converte o breakdown server-side (`/occurrences/by-neighborhood/`) no
 * modelo de UI, mantendo a mesma regra de topN + "Outros" da agregação
 * client-side, para os dois caminhos renderizarem igual. Assume a lista já
 * ordenada por incidentes desc (ordena por garantia).
 */
export function neighborhoodDataToRegionData(
  items: NeighborhoodDataItem[],
  topN = 8
): RegionData[] {
  const sorted = [...items].sort((a, b) => b.incidents - a.incidents);

  const result: RegionData[] = sorted.slice(0, topN).map((item, i) => ({
    region: item.neighborhood?.trim() || "Não identificado",
    incidents: item.incidents,
    fatalities: item.fatalities,
    color: REGION_COLORS[i % REGION_COLORS.length],
  }));

  const rest = sorted.slice(topN);
  if (rest.length > 0) {
    result.push({
      region: "Outros",
      incidents: rest.reduce((sum, v) => sum + v.incidents, 0),
      fatalities: rest.reduce((sum, v) => sum + v.fatalities, 0),
      color: OUTROS_COLOR,
    });
  }

  return result;
}

/**
 * Aggregate incidents by neighborhood, keeping the `topN` busiest and rolling
 * the remainder into an "Outros" bucket. Sorted by incident count descending.
 */
export function aggregateByNeighborhood(
  incidents: Incident[],
  topN = 8
): RegionData[] {
  const buckets = new Map<string, { incidents: number; fatalities: number }>();

  for (const incident of incidents) {
    const name = incident.neighborhood?.trim() || "Não identificado";
    const entry = buckets.get(name) ?? { incidents: 0, fatalities: 0 };
    entry.incidents += 1;
    entry.fatalities += incident.fatalities;
    buckets.set(name, entry);
  }

  const sorted = [...buckets.entries()].sort(
    (a, b) => b[1].incidents - a[1].incidents
  );

  const result: RegionData[] = sorted.slice(0, topN).map(([region, v], i) => ({
    region,
    incidents: v.incidents,
    fatalities: v.fatalities,
    color: REGION_COLORS[i % REGION_COLORS.length],
  }));

  const rest = sorted.slice(topN);
  if (rest.length > 0) {
    result.push({
      region: "Outros",
      incidents: rest.reduce((sum, [, v]) => sum + v.incidents, 0),
      fatalities: rest.reduce((sum, [, v]) => sum + v.fatalities, 0),
      color: "hsl(var(--muted-foreground))",
    });
  }

  return result;
}
