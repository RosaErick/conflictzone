/**
 * API Response Types
 *
 * These types match the ConflictZone API OpenAPI specification.
 */

// ============================================================================
// Common Types
// ============================================================================

export interface PaginationMeta {
  page: number;
  take: number;
  total: number;
  pages: number;
}

export interface ApiError {
  error: string;
}

// ============================================================================
// Health Check Types
// ============================================================================

export interface FogoCruzadoHealthResponse {
  status: 'online' | 'error';
  message: string;
  statusCode: number;
}

// `/health/` reflects the freshness of our own database (last ingestion run),
// which is a *different* signal from the external provider ping above. A null
// `lastIngestion` means no ingestion has ever completed.
export interface HealthResponse {
  status: string;
  lastIngestion: {
    status: string;
    finishedAt: string; // ISO datetime
    ageHours: number;
    fetched: number;
  } | null;
}

// ============================================================================
// Occurrence Types
// ============================================================================

export interface ApiOccurrence {
  id: string;
  lat: number;
  lng: number;
  address: string;
  date: string; // ISO datetime
  type: string;
  fatalities: number;
  injuries: number;
  policePresent: boolean;
  neighborhood: string;
  city: string;
  weight: number;
}

export interface OccurrencesResponse {
  data: ApiOccurrence[];
  pagination: PaginationMeta;
}

// ============================================================================
// Density (heatmap grid) Types
// ============================================================================

// GeoJSON FeatureCollection of cell-center Points; properties.count is the
// number of occurrences aggregated into that grid cell. Matches the backend
// /occurrences/density/ contract.
export interface DensityFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  properties: {
    count: number;
  };
}

export interface DensityResponse {
  type: 'FeatureCollection';
  features: DensityFeature[];
}

// ============================================================================
// Statistics Types
// ============================================================================

export interface StatsResponse {
  totalIncidents: number;
  totalFatalities: number;
  totalInjuries: number;
  policeInvolvedCount: number;
  policeInvolvedPercentage: number;
}

export interface MonthlyDataItem {
  month: string; // YYYY-MM format
  incidents: number;
  fatalities: number;
  injuries: number;
}

export interface MonthlyResponse {
  data: MonthlyDataItem[];
}

export interface CityDataItem {
  city: string;
  incidents: number;
  fatalities: number;
}

export interface ByCityResponse {
  data: CityDataItem[];
}

// ============================================================================
// Timeseries Types (server-side time grouping over the whole dataset)
// ============================================================================

// The backend only groups by day/week/month. "year" is aggregated client-side
// from month buckets (see lib/timeseries.ts).
export type TimeseriesGranularity = 'day' | 'week' | 'month';

export interface TimeseriesItem {
  period: string; // 'YYYY-MM-DD' (bucket start)
  incidents: number;
  fatalities: number;
  injuries: number;
}

export interface TimeseriesResponse {
  granularity: TimeseriesGranularity;
  data: TimeseriesItem[];
}

// ============================================================================
// By-neighborhood Types
// ============================================================================

export interface NeighborhoodDataItem {
  neighborhood: string;
  incidents: number;
  fatalities: number;
}

// ============================================================================
// By-type Types
// ============================================================================

export interface TypeDataItem {
  type: string;
  incidents: number;
  fatalities: number;
}

export interface ByTypeResponse {
  data: TypeDataItem[];
}

export interface ByNeighborhoodResponse {
  data: NeighborhoodDataItem[];
}

// ============================================================================
// Filter Options Types
// ============================================================================

export interface FiltersResponse {
  types: string[];
  cities: string[];
}

// ============================================================================
// Query Parameter Types
// ============================================================================

export interface OccurrenceQueryParams {
  initialdate?: string; // YYYY-MM-DD
  finaldate?: string; // YYYY-MM-DD
  type?: string | string[]; // one or many occurrence types (multi-select)
  city?: string;
  policePresent?: boolean;
  victimStatus?: 'all' | 'fatalities' | 'injuries' | 'none';
  // Spatial filter: "minLng,minLat,maxLng,maxLat" (minLng<maxLng, minLat<maxLat).
  bbox?: string;
  page?: number;
  take?: number;
  // Ordenação server-side: ex. "date" | "-neighborhood" (default "-date").
  ordering?: string;
}

// Density shares the common filters + bbox, plus the grid cell side in degrees
// (server clamps to 0.001–0.05; default 0.005 ≈ 500 m).
export interface DensityQueryParams {
  initialdate?: string;
  finaldate?: string;
  type?: string | string[];
  city?: string;
  policePresent?: boolean;
  victimStatus?: 'all' | 'fatalities' | 'injuries' | 'none';
  bbox?: string;
  cell?: number;
}

export interface StatsQueryParams {
  initialdate?: string;
  finaldate?: string;
  type?: string | string[]; // one or many occurrence types (multi-select)
  city?: string;
  policePresent?: boolean;
  victimStatus?: 'all' | 'fatalities' | 'injuries' | 'none';
}

// Reuse for monthly and by-city endpoints
export type MonthlyQueryParams = StatsQueryParams;
export type ByCityQueryParams = StatsQueryParams;

export interface FiltersQueryParams {
  initialdate?: string;
  finaldate?: string;
}

// Timeseries shares the common stat filters plus the server-side granularity.
export interface TimeseriesQueryParams {
  granularity: TimeseriesGranularity;
  initialdate?: string;
  finaldate?: string;
  type?: string | string[];
  city?: string;
  policePresent?: boolean;
  victimStatus?: 'all' | 'fatalities' | 'injuries' | 'none';
}

// Mesmos filtros do /stats/.
export type ByNeighborhoodQueryParams = StatsQueryParams;
export type ByTypeQueryParams = StatsQueryParams;
