/**
 * Occurrences API Service
 *
 * All API calls related to occurrences and statistics.
 */

import { API_ENDPOINTS } from '$lib/api/config';
import { apiClient } from './client';
import type {
  OccurrencesResponse,
  OccurrenceQueryParams,
  DensityResponse,
  DensityQueryParams,
  StatsResponse,
  StatsQueryParams,
  MonthlyResponse,
  MonthlyQueryParams,
  ByCityResponse,
  ByCityQueryParams,
  FiltersResponse,
  FiltersQueryParams,
  FogoCruzadoHealthResponse,
  HealthResponse,
  TimeseriesResponse,
  TimeseriesQueryParams,
  ByNeighborhoodResponse,
  ByNeighborhoodQueryParams,
  ByTypeResponse,
  ByTypeQueryParams,
} from '$lib/data/api-types';

/**
 * Fetch paginated occurrences with optional filters
 */
export async function getOccurrences(
  params?: OccurrenceQueryParams
): Promise<OccurrencesResponse> {
  return apiClient.get<OccurrencesResponse, OccurrenceQueryParams>(
    API_ENDPOINTS.OCCURRENCES,
    params
  );
}

/**
 * Fetch the density grid (GeoJSON FeatureCollection of cell centers with
 * properties.count) for the current bbox/filters. Used to feed the heatmap at
 * low zoom with a small payload.
 */
export async function getDensity(
  params?: DensityQueryParams
): Promise<DensityResponse> {
  return apiClient.get<DensityResponse, DensityQueryParams>(
    API_ENDPOINTS.OCCURRENCES_DENSITY,
    params
  );
}

/**
 * Fetch aggregated statistics
 */
export async function getStats(params?: StatsQueryParams): Promise<StatsResponse> {
  return apiClient.get<StatsResponse, StatsQueryParams>(
    API_ENDPOINTS.OCCURRENCES_STATS,
    params
  );
}

/**
 * Fetch the server-side time series (day/week/month) for the trend chart. Unlike
 * the client-side aggregation over a capped `take`, this covers the whole
 * dataset for the given filters, so it matches the stat cards.
 */
export async function getTimeseries(
  params: TimeseriesQueryParams
): Promise<TimeseriesResponse> {
  return apiClient.get<TimeseriesResponse, TimeseriesQueryParams>(
    API_ENDPOINTS.OCCURRENCES_TIMESERIES,
    params
  );
}

/**
 * Fetch breakdown by neighborhood over the whole dataset for the given
 * filters (unlike the client-side aggregation over a capped `take`). The
 * caller keeps a client-side fallback (`lib/regions.ts`) for resilience if
 * this request fails — degradação graciosa, não porque o endpoint não exista.
 */
export async function getByNeighborhood(
  params?: ByNeighborhoodQueryParams
): Promise<ByNeighborhoodResponse> {
  return apiClient.get<ByNeighborhoodResponse, ByNeighborhoodQueryParams>(
    API_ENDPOINTS.OCCURRENCES_BY_NEIGHBORHOOD,
    params
  );
}

/**
 * Fetch breakdown by incident type over the whole dataset for the given
 * filters. Mesma lógica do `getByNeighborhood` acima (o caller mantém um
 * fallback client-side em `lib/typeRanking.ts`).
 */
export async function getByTypeData(
  params?: ByTypeQueryParams
): Promise<ByTypeResponse> {
  return apiClient.get<ByTypeResponse, ByTypeQueryParams>(
    API_ENDPOINTS.OCCURRENCES_BY_TYPE,
    params
  );
}

/**
 * Fetch monthly breakdown for trend charts
 */
export async function getMonthlyData(
  params?: MonthlyQueryParams
): Promise<MonthlyResponse> {
  return apiClient.get<MonthlyResponse, MonthlyQueryParams>(
    API_ENDPOINTS.OCCURRENCES_MONTHLY,
    params
  );
}

/**
 * Fetch breakdown by city for region charts
 */
export async function getByCityData(
  params?: ByCityQueryParams
): Promise<ByCityResponse> {
  return apiClient.get<ByCityResponse, ByCityQueryParams>(
    API_ENDPOINTS.OCCURRENCES_BY_CITY,
    params
  );
}

/**
 * Fetch available filter options (types and cities)
 */
export async function getFilterOptions(
  params?: FiltersQueryParams
): Promise<FiltersResponse> {
  return apiClient.get<FiltersResponse, FiltersQueryParams>(
    API_ENDPOINTS.OCCURRENCES_FILTERS,
    params
  );
}

/**
 * Database freshness health check. `lastIngestion.ageHours` tells how stale the
 * stored data is — a different signal from the external-provider ping below.
 */
export async function getHealth(): Promise<HealthResponse> {
  return apiClient.get<HealthResponse>(API_ENDPOINTS.HEALTH);
}

/**
 * Check if Fogo Cruzado API is online
 */
export async function checkFogoCruzadoHealth(): Promise<FogoCruzadoHealthResponse> {
  return apiClient.get<FogoCruzadoHealthResponse>(API_ENDPOINTS.HEALTH_FOGO_CRUZADO);
}
