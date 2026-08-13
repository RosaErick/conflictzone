import type { Incident } from "$lib/data/ui-types";
import type { StatsQueryParams } from "$lib/data/api-types";
import {
  differenceInCalendarDays,
  format,
  isAfter,
  isBefore,
  isValid,
  parse,
  subDays,
  subMonths,
} from "date-fns";

// Region is locked to Rio de Janeiro for now (the backend only serves RJ data).
export const DEFAULT_REGION = "Rio de Janeiro";

// The dataset starts in 2020 (backfill floor); the date picker must not allow
// anything earlier. Single source of truth for the min selectable date.
export const MIN_DATE = new Date(2020, 0, 1);

/** Latest selectable date — data only goes up to "now". */
export function getMaxDate() {
  return new Date();
}

/** Default period shown on first load: the last month up to today. */
export function getDefaultDateRange() {
  const end = new Date();
  return { start: subMonths(end, 1), end };
}

export interface FilterState {
  dateRange: {
    start: Date | undefined;
    end: Date | undefined;
  };
  regions: string[];
  incidentTypes: string[];
  policePresence: "all" | "present" | "absent";
  victimStatus: "all" | "fatalities" | "injuries" | "none";
  timeOfDay: "all" | "morning" | "afternoon" | "evening" | "night";
}

export const defaultFilters: FilterState = {
  dateRange: getDefaultDateRange(),
  regions: [DEFAULT_REGION],
  incidentTypes: [],
  policePresence: "all",
  victimStatus: "all",
  timeOfDay: "all",
};

// Note: regions and incidentTypes are now loaded dynamically from the API
// via the useFilterOptions hook. These are kept as fallbacks.
export const defaultRegions: string[] = [];
export const defaultIncidentTypes: string[] = [];

/**
 * Convert frontend FilterState to API query parameters
 */
export function filtersToApiParams(filters: FilterState): StatsQueryParams {
  const params: StatsQueryParams = {};

  if (filters.dateRange.start) {
    params.initialdate = format(filters.dateRange.start, "yyyy-MM-dd");
  }

  if (filters.dateRange.end) {
    params.finaldate = format(filters.dateRange.end, "yyyy-MM-dd");
  }

  // API supports a single city filter; region is locked to Rio for now.
  if (filters.regions.length > 0) {
    params.city = filters.regions[0];
  }

  // Send every selected type — the backend accepts repeated `type` params.
  if (filters.incidentTypes.length > 0) {
    params.type = filters.incidentTypes;
  }

  if (filters.policePresence === "present") {
    params.policePresent = true;
  } else if (filters.policePresence === "absent") {
    params.policePresent = false;
  }

  if (filters.victimStatus !== "all") {
    params.victimStatus = filters.victimStatus;
  }

  return params;
}

/**
 * Build the params for the period *immediately before* the current one (same
 * duration, all other filters preserved), for the compare-periods feature.
 * Returns null when the current range is open-ended (we can't infer a length).
 */
export function previousPeriodParams(
  params: StatsQueryParams
): StatsQueryParams | null {
  if (!params.initialdate || !params.finaldate) return null;

  const start = parse(params.initialdate, "yyyy-MM-dd", new Date());
  const end = parse(params.finaldate, "yyyy-MM-dd", new Date());
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;

  // Inclusive day span of the current window.
  const days = differenceInCalendarDays(end, start) + 1;
  const prevEnd = subDays(start, 1);
  const prevStart = subDays(prevEnd, days - 1);

  // Don't let the comparison window fall before the dataset floor.
  const clampedStart = prevStart < MIN_DATE ? MIN_DATE : prevStart;
  if (prevEnd < MIN_DATE) return null;

  return {
    ...params,
    initialdate: format(clampedStart, "yyyy-MM-dd"),
    finaldate: format(prevEnd, "yyyy-MM-dd"),
  };
}

/** Percent change from `previous` to `current`, guarding divide-by-zero. */
export function percentChange(
  current: number,
  previous: number
): number | null {
  if (previous === 0) return current === 0 ? 0 : null; // null = "n/a" (∞)
  return ((current - previous) / previous) * 100;
}

export const timeOfDayOptions = [
  { value: "all", label: "Todos os horários" },
  { value: "morning", label: "Manhã (6h-12h)" },
  { value: "afternoon", label: "Tarde (12h-18h)" },
  { value: "evening", label: "Noite (18h-22h)" },
  { value: "night", label: "Madrugada (22h-6h)" },
];

export const policeOptions = [
  { value: "all", label: "Todos" },
  { value: "present", label: "Polícia presente" },
  { value: "absent", label: "Polícia ausente" },
];

export const victimOptions = [
  { value: "all", label: "Todos" },
  { value: "fatalities", label: "Com fatalidades" },
  { value: "injuries", label: "Com feridos" },
  { value: "none", label: "Sem vítimas" },
];

function getTimeOfDay(time: string): "morning" | "afternoon" | "evening" | "night" {
  const hour = parseInt(time.split(":")[0], 10);
  if (hour >= 6 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 22) return "evening";
  return "night";
}

/**
 * Filter a list of incidents by the client-only time-of-day bucket (the API has
 * no hour parameter). `"all"` returns the list unchanged.
 */
export function filterByTimeOfDay(
  incidents: Incident[],
  timeOfDay: FilterState["timeOfDay"]
): Incident[] {
  if (timeOfDay === "all") return incidents;
  return incidents.filter((incident) => getTimeOfDay(incident.time) === timeOfDay);
}

export function filterIncidents(incidents: Incident[], filters: FilterState): Incident[] {
  return incidents.filter((incident) => {
    // Date range filter
    if (filters.dateRange.start) {
      const incidentDate = new Date(incident.date);
      if (incidentDate < filters.dateRange.start) return false;
    }
    if (filters.dateRange.end) {
      const incidentDate = new Date(incident.date);
      if (incidentDate > filters.dateRange.end) return false;
    }

    // Region filter
    if (filters.regions.length > 0 && !filters.regions.includes(incident.region)) {
      return false;
    }

    // Incident type filter
    if (filters.incidentTypes.length > 0 && !filters.incidentTypes.includes(incident.type)) {
      return false;
    }

    // Police presence filter
    if (filters.policePresence === "present" && !incident.policePresent) return false;
    if (filters.policePresence === "absent" && incident.policePresent) return false;

    // Victim status filter
    if (filters.victimStatus === "fatalities" && incident.fatalities === 0) return false;
    if (filters.victimStatus === "injuries" && incident.injuries === 0) return false;
    if (filters.victimStatus === "none" && (incident.fatalities > 0 || incident.injuries > 0)) return false;

    // Time of day filter
    if (filters.timeOfDay !== "all") {
      const timeOfDay = getTimeOfDay(incident.time);
      if (timeOfDay !== filters.timeOfDay) return false;
    }

    return true;
  });
}

export function exportToCSV(incidents: Incident[], filename: string = "fogo-cruzado-data") {
  const headers = [
    "ID",
    "Data",
    "Hora",
    "Região",
    "Bairro",
    "Tipo",
    "Fatalidades",
    "Feridos",
    "Polícia Presente",
    "Latitude",
    "Longitude",
  ];

  const rows = incidents.map((incident) => [
    incident.id,
    incident.date,
    incident.time,
    incident.region,
    incident.neighborhood,
    incident.type,
    incident.fatalities,
    incident.injuries,
    incident.policePresent ? "Sim" : "Não",
    incident.latitude,
    incident.longitude,
  ]);

  const csvContent = [
    headers.join(","),
    ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}-${new Date().toISOString().split("T")[0]}.csv`;
  link.click();
}

export function exportToJSON(incidents: Incident[], filename: string = "fogo-cruzado-data") {
  const jsonContent = JSON.stringify(incidents, null, 2);
  const blob = new Blob([jsonContent], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}-${new Date().toISOString().split("T")[0]}.json`;
  link.click();
}

// ============================================================================
// Deep-linking: FilterState <-> URL query string
// ============================================================================
//
// Param schema (all optional; missing → default):
//   from, to       date bounds, yyyy-MM-dd, validated against [MIN_DATE, today]
//   type           repeatable incident type (?type=A&type=B)
//   police         "present" | "absent"
//   victim         "fatalities" | "injuries" | "none"
//   time           "morning" | "afternoon" | "evening" | "night"
// `regions` is omitted (locked to Rio).

const POLICE_VALUES = ["present", "absent"] as const;
const VICTIM_VALUES = ["fatalities", "injuries", "none"] as const;
const TIME_VALUES = ["morning", "afternoon", "evening", "night"] as const;

function parseUrlDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const parsed = parse(value, "yyyy-MM-dd", new Date());
  if (!isValid(parsed) || format(parsed, "yyyy-MM-dd") !== value) return undefined;
  if (isBefore(parsed, MIN_DATE) || isAfter(parsed, getMaxDate())) return undefined;
  return parsed;
}

function inSet<T extends string>(
  value: string | null,
  allowed: readonly T[]
): T | undefined {
  return value && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

/** Serialize a FilterState into URLSearchParams for deep-linking. */
export function filtersToSearchParams(filters: FilterState): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.dateRange.start) {
    params.set("from", format(filters.dateRange.start, "yyyy-MM-dd"));
  }
  if (filters.dateRange.end) {
    params.set("to", format(filters.dateRange.end, "yyyy-MM-dd"));
  }
  for (const type of filters.incidentTypes) params.append("type", type);
  if (filters.policePresence !== "all") params.set("police", filters.policePresence);
  if (filters.victimStatus !== "all") params.set("victim", filters.victimStatus);
  if (filters.timeOfDay !== "all") params.set("time", filters.timeOfDay);

  return params;
}

/**
 * Hydrate a FilterState from URL params, falling back to defaults for anything
 * missing or invalid (dates validated against MIN_DATE/today). If neither date
 * bound is present, the default last-month range is used.
 */
export function filtersFromSearchParams(params: URLSearchParams): FilterState {
  const from = parseUrlDate(params.get("from"));
  const to = parseUrlDate(params.get("to"));

  let dateRange = defaultFilters.dateRange;
  if (params.has("from") || params.has("to")) {
    // Order defensively if both present and reversed.
    let start = from;
    let end = to;
    if (start && end && isAfter(start, end)) [start, end] = [end, start];
    dateRange = { start, end };
  }

  return {
    dateRange,
    regions: [DEFAULT_REGION],
    incidentTypes: params.getAll("type").filter(Boolean),
    policePresence: inSet(params.get("police"), POLICE_VALUES) ?? "all",
    victimStatus: inSet(params.get("victim"), VICTIM_VALUES) ?? "all",
    timeOfDay: inSet(params.get("time"), TIME_VALUES) ?? "all",
  };
}
