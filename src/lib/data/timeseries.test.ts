import { describe, it, expect } from "vitest";
import { serverGranularity, toTrendPoints } from "./timeseries";
import type { TimeseriesItem } from "$lib/data/api-types";

const items: TimeseriesItem[] = [
  { period: "2023-12-01", incidents: 5, fatalities: 1, injuries: 2 },
  { period: "2024-01-01", incidents: 10, fatalities: 2, injuries: 3 },
  { period: "2024-02-01", incidents: 20, fatalities: 4, injuries: 6 },
];

describe("serverGranularity", () => {
  it("passes day/week/month straight through", () => {
    expect(serverGranularity("day")).toBe("day");
    expect(serverGranularity("week")).toBe("week");
    expect(serverGranularity("month")).toBe("month");
  });

  it("maps the UI-only 'year' to a monthly server request", () => {
    expect(serverGranularity("year")).toBe("month");
  });
});

describe("toTrendPoints", () => {
  it("maps month items to sorted chart points with labels", () => {
    const points = toTrendPoints(items, "month");
    expect(points).toHaveLength(3);
    expect(points.map((p) => p.key)).toEqual(["2023-12-01", "2024-01-01", "2024-02-01"]);
    expect(points[0].incidents).toBe(5);
  });

  it("sorts unordered input by key", () => {
    const shuffled = [items[2], items[0], items[1]];
    const points = toTrendPoints(shuffled, "day");
    expect(points.map((p) => p.key)).toEqual(["2023-12-01", "2024-01-01", "2024-02-01"]);
  });

  it("rolls monthly buckets up into calendar years for 'year'", () => {
    const points = toTrendPoints(items, "year");
    expect(points.map((p) => p.key)).toEqual(["2023", "2024"]);
    const y2023 = points.find((p) => p.key === "2023")!;
    const y2024 = points.find((p) => p.key === "2024")!;
    expect(y2023.incidents).toBe(5);
    expect(y2024.incidents).toBe(30); // 10 + 20
    expect(y2024.fatalities).toBe(6); // 2 + 4
    expect(y2024.injuries).toBe(9); // 3 + 6
    expect(y2024.label).toBe("2024");
  });

  it("falls back to the raw period string for unparseable dates", () => {
    const points = toTrendPoints([{ period: "not-a-date", incidents: 1, fatalities: 0, injuries: 0 }], "day");
    expect(points[0].label).toBe("not-a-date");
  });

  it("returns an empty array for empty input", () => {
    expect(toTrendPoints([], "month")).toEqual([]);
    expect(toTrendPoints([], "year")).toEqual([]);
  });
});
