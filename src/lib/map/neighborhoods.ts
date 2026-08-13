/**
 * Pure helpers for the "go to a neighborhood" search (no React, no fetch).
 *
 * There is no paid geocoder (cost R$0). Instead we derive an approximate
 * centroid for each neighborhood from the incidents already loaded on the map,
 * by averaging their coordinates. Precision is "good enough to fly there", not
 * survey-grade — the dataset is the source of truth for where incidents cluster.
 */
import type { Incident } from '$lib/data/ui-types';

export interface NeighborhoodCentroid {
  neighborhood: string;
  /** [lng, lat] mean of the incidents in this neighborhood. */
  center: [number, number];
  count: number;
}

/**
 * Group incidents by neighborhood and compute the mean coordinate of each.
 * Skips incidents without a neighborhood label or with non-finite coordinates.
 * Returned sorted by name (stable order for the combobox).
 */
export function neighborhoodCentroids(incidents: Incident[]): NeighborhoodCentroid[] {
  const acc = new Map<string, { lng: number; lat: number; count: number }>();

  for (const incident of incidents) {
    const name = incident.neighborhood?.trim();
    if (!name) continue;
    if (!Number.isFinite(incident.longitude) || !Number.isFinite(incident.latitude)) {
      continue;
    }
    const entry = acc.get(name) ?? { lng: 0, lat: 0, count: 0 };
    entry.lng += incident.longitude;
    entry.lat += incident.latitude;
    entry.count += 1;
    acc.set(name, entry);
  }

  return Array.from(acc.entries())
    .map(([neighborhood, { lng, lat, count }]) => ({
      neighborhood,
      center: [lng / count, lat / count] as [number, number],
      count,
    }))
    .sort((a, b) => a.neighborhood.localeCompare(b.neighborhood, 'pt-BR'));
}
