import { describe, it, expect } from "vitest";
import {
  filtersToApiParams,
  previousPeriodParams,
  percentChange,
  filtersToSearchParams,
  filtersFromSearchParams,
  defaultFilters,
  DEFAULT_REGION,
  MIN_DATE,
  type FilterState,
} from "./filters";

function makeFilters(overrides: Partial<FilterState> = {}): FilterState {
  return {
    dateRange: { start: new Date(2024, 0, 1), end: new Date(2024, 0, 31) },
    regions: [DEFAULT_REGION],
    incidentTypes: [],
    policePresence: "all",
    victimStatus: "all",
    timeOfDay: "all",
    ...overrides,
  };
}

describe("filtersToApiParams", () => {
  it("maps date range to initialdate/finaldate (yyyy-MM-dd)", () => {
    const params = filtersToApiParams(makeFilters());
    expect(params.initialdate).toBe("2024-01-01");
    expect(params.finaldate).toBe("2024-01-31");
  });

  it("locks city to the first region", () => {
    const params = filtersToApiParams(makeFilters());
    expect(params.city).toBe(DEFAULT_REGION);
  });

  it("sends every selected incident type", () => {
    const params = filtersToApiParams(makeFilters({ incidentTypes: ["Tiroteio", "Disparo"] }));
    expect(params.type).toEqual(["Tiroteio", "Disparo"]);
  });

  it("omits type when none selected", () => {
    const params = filtersToApiParams(makeFilters({ incidentTypes: [] }));
    expect(params.type).toBeUndefined();
  });

  it("maps police presence to boolean (present/absent), omits 'all'", () => {
    expect(filtersToApiParams(makeFilters({ policePresence: "present" })).policePresent).toBe(true);
    expect(filtersToApiParams(makeFilters({ policePresence: "absent" })).policePresent).toBe(false);
    expect(filtersToApiParams(makeFilters({ policePresence: "all" })).policePresent).toBeUndefined();
  });

  it("passes victimStatus through except 'all'", () => {
    expect(filtersToApiParams(makeFilters({ victimStatus: "fatalities" })).victimStatus).toBe("fatalities");
    expect(filtersToApiParams(makeFilters({ victimStatus: "all" })).victimStatus).toBeUndefined();
  });

  it("does not emit time-of-day (client-only filter)", () => {
    const params = filtersToApiParams(makeFilters({ timeOfDay: "morning" })) as Record<string, unknown>;
    expect(params.time).toBeUndefined();
    expect(params.timeOfDay).toBeUndefined();
  });
});

describe("previousPeriodParams", () => {
  it("returns the immediately-preceding window of the same length", () => {
    const prev = previousPeriodParams({ initialdate: "2024-02-01", finaldate: "2024-02-29" });
    // Feb 2024 has 29 days; previous window ends Jan 31 and spans 29 days back.
    expect(prev).not.toBeNull();
    expect(prev!.finaldate).toBe("2024-01-31");
    expect(prev!.initialdate).toBe("2024-01-03");
  });

  it("preserves other filters", () => {
    const prev = previousPeriodParams({
      initialdate: "2024-02-01",
      finaldate: "2024-02-10",
      city: "Rio de Janeiro",
      type: ["Tiroteio"],
    });
    expect(prev!.city).toBe("Rio de Janeiro");
    expect(prev!.type).toEqual(["Tiroteio"]);
  });

  it("returns null when the range is open-ended", () => {
    expect(previousPeriodParams({ initialdate: "2024-02-01" })).toBeNull();
    expect(previousPeriodParams({ finaldate: "2024-02-01" })).toBeNull();
    expect(previousPeriodParams({})).toBeNull();
  });

  it("clamps the previous start to MIN_DATE but keeps the window if its end is valid", () => {
    const prev = previousPeriodParams({ initialdate: "2020-01-10", finaldate: "2020-01-20" });
    expect(prev).not.toBeNull();
    expect(prev!.initialdate).toBe("2020-01-01"); // clamped to MIN_DATE
    expect(prev!.finaldate).toBe("2020-01-09");
  });

  it("returns null when the whole previous window predates MIN_DATE", () => {
    expect(previousPeriodParams({ initialdate: "2020-01-01", finaldate: "2020-01-05" })).toBeNull();
  });
});

describe("percentChange", () => {
  it("computes the signed percentage change", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
  });

  it("returns 0 when both are zero", () => {
    expect(percentChange(0, 0)).toBe(0);
  });

  it("returns null (n/a) when previous is 0 but current is not", () => {
    expect(percentChange(10, 0)).toBeNull();
  });
});

describe("filtersToSearchParams / filtersFromSearchParams (round-trip)", () => {
  it("serializes non-default fields to the URL schema", () => {
    const params = filtersToSearchParams(
      makeFilters({
        incidentTypes: ["Tiroteio", "Disparo"],
        policePresence: "present",
        victimStatus: "fatalities",
        timeOfDay: "night",
      })
    );
    expect(params.get("from")).toBe("2024-01-01");
    expect(params.get("to")).toBe("2024-01-31");
    expect(params.getAll("type")).toEqual(["Tiroteio", "Disparo"]);
    expect(params.get("police")).toBe("present");
    expect(params.get("victim")).toBe("fatalities");
    expect(params.get("time")).toBe("night");
  });

  it("omits defaults (police/victim/time = all)", () => {
    const params = filtersToSearchParams(makeFilters());
    expect(params.has("police")).toBe(false);
    expect(params.has("victim")).toBe(false);
    expect(params.has("time")).toBe(false);
  });

  it("round-trips through searchParams", () => {
    const original = makeFilters({
      incidentTypes: ["Tiroteio"],
      policePresence: "absent",
      victimStatus: "injuries",
      timeOfDay: "morning",
    });
    const restored = filtersFromSearchParams(filtersToSearchParams(original));
    expect(restored.incidentTypes).toEqual(["Tiroteio"]);
    expect(restored.policePresence).toBe("absent");
    expect(restored.victimStatus).toBe("injuries");
    expect(restored.timeOfDay).toBe("morning");
    expect(restored.regions).toEqual([DEFAULT_REGION]);
  });

  it("falls back to defaults for missing/invalid params", () => {
    const restored = filtersFromSearchParams(new URLSearchParams("police=bogus&victim=&time=xyz"));
    expect(restored.policePresence).toBe("all");
    expect(restored.victimStatus).toBe("all");
    expect(restored.timeOfDay).toBe("all");
    expect(restored.dateRange).toEqual(defaultFilters.dateRange);
  });

  it("rejects dates before MIN_DATE (2020) and after today", () => {
    const tooEarly = filtersFromSearchParams(new URLSearchParams("from=2019-12-31"));
    expect(tooEarly.dateRange.start).toBeUndefined();

    const future = filtersFromSearchParams(new URLSearchParams("to=2999-01-01"));
    expect(future.dateRange.end).toBeUndefined();

    const valid = filtersFromSearchParams(new URLSearchParams("from=2020-01-01"));
    expect(valid.dateRange.start?.getFullYear()).toBe(MIN_DATE.getFullYear());
  });

  it("rejects malformed date strings", () => {
    const restored = filtersFromSearchParams(new URLSearchParams("from=2024-13-40"));
    expect(restored.dateRange.start).toBeUndefined();
  });

  it("orders reversed date bounds", () => {
    const restored = filtersFromSearchParams(new URLSearchParams("from=2024-02-01&to=2024-01-01"));
    expect(restored.dateRange.start && restored.dateRange.end).toBeTruthy();
    expect(restored.dateRange.start! <= restored.dateRange.end!).toBe(true);
  });
});
