/**
 * API configuration.
 *
 * ## Why dev goes through a proxy instead of straight at VITE_API_URL
 *
 * The backend's CORS allowlist names specific dev origins (`localhost:5173`,
 * `localhost:8080`). Vite, when its preferred port is busy, **silently** moves
 * to the next free one — and on `localhost:5174` every single request is
 * rejected by CORS. The failure mode is brutal to diagnose because nothing
 * "breaks": the app renders, the lede stays silent (it's built to stay silent
 * when data is missing), the map draws no points, and it all looks like a UI
 * problem. That is exactly what happened on 2026-08-13 — a dev server that had
 * drifted to 5174 showed an entirely empty app.
 *
 * Requests in dev therefore go to a same-origin path (`/api/...`) which
 * `vite.config.ts` proxies to `VITE_API_URL`. Same-origin means CORS never
 * applies, on **any** port. `VITE_API_URL` still names the real backend — it
 * became the proxy's target rather than the browser's target.
 *
 * In a production build there is no dev server, so the absolute URL is used.
 *
 * The switch is `MODE === 'development'`, NOT `import.meta.env.DEV`. Vitest
 * also sets `DEV === true` (MODE is `'test'` there), so keying off DEV routes
 * the unit tests through a proxy prefix that only exists inside a running dev
 * server — which broke 7 query-seam tests the first time this was written.
 */

const DEV_PROXY_PREFIX = '/api';

export const API_CONFIG = {
  BASE_URL:
    import.meta.env.MODE === 'development'
      ? DEV_PROXY_PREFIX
      : import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',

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
