/**
 * Incident-type ranking aggregation (T9.2).
 *
 * `typeDataToTypeRank` converts the server-side `/occurrences/by-type/`
 * breakdown (whole dataset for the period). `aggregateByType` is the
 * client-side fallback over the capped `take=2000` fetch, used when the
 * endpoint request fails (see `docs/specs/breakdown-por-tipo/`). Pure
 * (no React/DOM).
 */
import type { Incident } from "$lib/data/ui-types";
import type { TypeDataItem } from "$lib/data/api-types";

export interface TypeRankItem {
  /** Incident type label (blank → "Não identificado"). */
  type: string;
  /** Number of occurrences of this type. */
  count: number;
  /** Fatalities summed across this type (kept for tooltips/future use). */
  fatalities: number;
}

/**
 * Count incidents per type, sorted by count descending. Ties break
 * alphabetically (stable, deterministic output for tests). When `topN` is given
 * only the busiest `topN` types are returned (no "Outros" bucket — a ranking is
 * a leaderboard, the long tail is just truncated).
 */
export function aggregateByType(
  incidents: Incident[],
  topN?: number
): TypeRankItem[] {
  const buckets = new Map<string, { count: number; fatalities: number }>();

  for (const incident of incidents) {
    const type = incident.type?.trim() || "Não identificado";
    const entry = buckets.get(type) ?? { count: 0, fatalities: 0 };
    entry.count += 1;
    entry.fatalities += incident.fatalities;
    buckets.set(type, entry);
  }

  const ranked = [...buckets.entries()]
    .map(([type, v]) => ({ type, count: v.count, fatalities: v.fatalities }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  return typeof topN === "number" ? ranked.slice(0, topN) : ranked;
}

/**
 * Convert the `/occurrences/by-type/` breakdown into the same ranking model
 * `aggregateByType` produces, so `TypeRanking` renders identically regardless
 * of which source fed it. Sorted by count descending (the backend doesn't
 * guarantee order); ties break alphabetically like `aggregateByType`.
 */
export function typeDataToTypeRank(
  items: TypeDataItem[],
  topN?: number
): TypeRankItem[] {
  const ranked = items
    .map((item) => ({
      type: item.type?.trim() || "Não identificado",
      count: item.incidents,
      fatalities: item.fatalities,
    }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  return typeof topN === "number" ? ranked.slice(0, topN) : ranked;
}
