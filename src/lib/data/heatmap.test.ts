import { describe, it, expect } from "vitest";
import { aggregateHourWeekday, WEEKDAY_LABELS, HOURS } from "./heatmap";
import { heatmapCellColor, HEATMAP_EMPTY, HEATMAP_EMPTY_DARK, DENSITY_RAMP } from "$lib/viz/colors";
import type { Incident } from "$lib/data/ui-types";

function incident(date: string, time: string): Incident {
  return {
    id: `id-${Math.random()}`,
    date,
    time,
    region: "Rio de Janeiro",
    neighborhood: "Maré",
    address: "Rua Exemplo, Maré",
    type: "Tiroteio",
    fatalities: 0,
    injuries: 0,
    policePresent: false,
    latitude: 0,
    longitude: 0,
  };
}

describe("aggregateHourWeekday", () => {
  it("returns a full 7x24 grid pre-filled with zeros", () => {
    const { grid } = aggregateHourWeekday([]);
    expect(grid).toHaveLength(7);
    expect(grid.every((row) => row.length === 24)).toBe(true);
    expect(grid.flat().every((cell) => cell === 0)).toBe(true);
  });

  it("buckets an incident by its local weekday and hour", () => {
    // 2024-01-01 is a Monday → getDay() === 1. Time 14:30 → hour 14.
    const { grid, max, total } = aggregateHourWeekday([
      incident("2024-01-01", "14:30"),
    ]);
    expect(grid[1][14]).toBe(1);
    expect(max).toBe(1);
    expect(total).toBe(1);
  });

  it("does not apply a UTC shift to the weekday", () => {
    // Parsed as local midnight, not UTC: 2024-01-01 stays Monday (1), not Sunday.
    const { grid } = aggregateHourWeekday([incident("2024-01-01", "00:00")]);
    expect(grid[1][0]).toBe(1);
    expect(grid[0][0]).toBe(0);
  });

  it("accumulates multiple incidents in the same cell and tracks max", () => {
    const { grid, max, total } = aggregateHourWeekday([
      incident("2024-01-01", "09:00"),
      incident("2024-01-01", "09:15"),
      incident("2024-01-01", "09:59"),
    ]);
    expect(grid[1][9]).toBe(3);
    expect(max).toBe(3);
    expect(total).toBe(3);
  });

  it("skips incidents with unparsable date or time", () => {
    const { total, max } = aggregateHourWeekday([
      incident("", "09:00"),
      incident("2024-01-01", ""),
      incident("2024-01-01", "99:00"),
    ]);
    expect(total).toBe(0);
    expect(max).toBe(0);
  });

  it("exposes 7 weekday labels and 24 hours", () => {
    expect(WEEKDAY_LABELS).toHaveLength(7);
    expect(HOURS).toEqual(Array.from({ length: 24 }, (_, h) => h));
  });
});

describe("heatmapCellColor", () => {
  it("returns the empty surface color for zero count or zero max", () => {
    expect(heatmapCellColor(0, 10)).toBe(HEATMAP_EMPTY);
    expect(heatmapCellColor(5, 0)).toBe(HEATMAP_EMPTY);
  });

  it("steps up the single-hue ramp by share of max", () => {
    // Sequential = one hue, light→dark, discrete steps shared with the legend.
    // (The old amber→red hue rotation was a two-hue ramp — replaced, see
    // docs/decisions.md ADR-004.)
    const low = heatmapCellColor(1, 100);
    const high = heatmapCellColor(100, 100);
    expect(low).toBe(DENSITY_RAMP.light[0]);
    expect(high).toBe(DENSITY_RAMP.light.at(-1));
    expect(low).not.toBe(high);
  });

  it("never returns the empty color for a non-zero count", () => {
    // A count of 1 against a huge max still has to be visible, not the surface.
    expect(heatmapCellColor(1, 10_000)).not.toBe(HEATMAP_EMPTY);
  });

  it("uses the dark ramp and dark surface in dark mode", () => {
    expect(heatmapCellColor(0, 10, "dark")).toBe(HEATMAP_EMPTY_DARK);
    expect(heatmapCellColor(100, 100, "dark")).toBe(DENSITY_RAMP.dark.at(-1));
  });

  it("clamps counts above max to the most intense color", () => {
    expect(heatmapCellColor(200, 100)).toBe(heatmapCellColor(100, 100));
  });
});
