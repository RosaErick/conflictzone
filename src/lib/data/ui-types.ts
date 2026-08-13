/**
 * UI domain models.
 *
 * These are the shapes the UI renders, distinct from the raw API contract in
 * `types/api.ts`. The bridge from API → UI lives in `utils/transformers.ts`.
 * (Formerly declared in `data/mockData.ts` — a scaffold leftover; the mock data
 * is gone, only the types remain.)
 */

export interface Incident {
  id: string;
  date: string;
  time: string;
  region: string;
  neighborhood: string;
  /**
   * Endereço aproximado, como o provedor registrou ("Rua Tonelero - Copacabana,
   * Rio de Janeiro - RJ, Brasil"). A API sempre devolveu isto e o modelo de UI
   * descartava — e é a informação mais útil num popup de mapa, porque responde
   * "onde exatamente", que é justamente o que o ponto sozinho não diz.
   */
  address: string;
  type: string;
  fatalities: number;
  injuries: number;
  policePresent: boolean;
  latitude: number;
  longitude: number;
}

export interface MonthlyData {
  month: string;
  incidents: number;
  fatalities: number;
  injuries: number;
}

export interface RegionData {
  region: string;
  incidents: number;
  fatalities: number;
  color: string;
}

/**
 * Ordenação atual da tabela de ocorrências (server-side via `ordering`).
 * `field` é uma chave de `IncidentTable`'s `SORTABLE_COLUMNS` (ver
 * `components/IncidentTable.tsx`), que por sua vez espelha o
 * `ORDERING_FIELDS` do backend (`conflictzone-api/api/selectors.py`).
 */
export type TableSort = { field: string; dir: "asc" | "desc" } | null;
