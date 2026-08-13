/**
 * API Configuration
 *
 * Change API_BASE_URL for different environments.
 * In production, this could be loaded from environment variables.
 */

export const API_CONFIG = {
  // Change this URL when deploying to production
  BASE_URL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',

  // Default pagination settings
  DEFAULT_PAGE_SIZE: 100,
  MAX_PAGE_SIZE: 1000,

  // Request timeout in milliseconds
  TIMEOUT: 30000,
} as const;

// API Endpoints
export const API_ENDPOINTS = {
  HEALTH: '/health/',
  HEALTH_FOGO_CRUZADO: '/health/fogo-cruzado/',
  OCCURRENCES: '/occurrences/',
  OCCURRENCES_DENSITY: '/occurrences/density/',
  OCCURRENCES_STATS: '/occurrences/stats/',
  OCCURRENCES_TIMESERIES: '/occurrences/timeseries/',
  OCCURRENCES_MONTHLY: '/occurrences/monthly/',
  OCCURRENCES_BY_CITY: '/occurrences/by-city/',
  OCCURRENCES_BY_NEIGHBORHOOD: '/occurrences/by-neighborhood/',
  OCCURRENCES_BY_TYPE: '/occurrences/by-type/',
  OCCURRENCES_FILTERS: '/occurrences/filters/',
} as const;
