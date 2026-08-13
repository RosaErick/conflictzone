import { describe, it, expect } from "vitest";
import { DENSITY_CELL, CELL_MIN, CELL_MAX } from "./map";

describe("DENSITY_CELL", () => {
  it("stays within the backend-clamped range", () => {
    expect(DENSITY_CELL).toBeGreaterThanOrEqual(CELL_MIN);
    expect(DENSITY_CELL).toBeLessThanOrEqual(CELL_MAX);
  });
});
