import { describe, it, expect } from "vitest";
import { aggregateByType } from "./typeRanking";
import type { Incident } from "$lib/data/ui-types";

function incident(type: string, fatalities = 0): Incident {
  return {
    id: `id-${Math.random()}`,
    date: "2024-01-01",
    time: "12:00",
    region: "Rio de Janeiro",
    neighborhood: "Maré",
    address: "Rua Exemplo, Maré",
    type,
    fatalities,
    injuries: 0,
    policePresent: false,
    latitude: 0,
    longitude: 0,
  };
}

describe("aggregateByType", () => {
  it("counts incidents per type and sums fatalities", () => {
    const result = aggregateByType([
      incident("Tiroteio", 1),
      incident("Tiroteio", 2),
      incident("Bala perdida", 0),
    ]);
    const tiroteio = result.find((r) => r.type === "Tiroteio")!;
    expect(tiroteio.count).toBe(2);
    expect(tiroteio.fatalities).toBe(3);
  });

  it("sorts by count descending", () => {
    const result = aggregateByType([
      incident("A"),
      incident("B"),
      incident("B"),
      incident("C"),
      incident("C"),
      incident("C"),
    ]);
    expect(result.map((r) => r.type)).toEqual(["C", "B", "A"]);
  });

  it("breaks count ties alphabetically (deterministic)", () => {
    const result = aggregateByType([incident("Zebra"), incident("Alpha")]);
    expect(result.map((r) => r.type)).toEqual(["Alpha", "Zebra"]);
  });

  it("truncates to topN without an 'Outros' bucket", () => {
    const result = aggregateByType(
      [incident("A"), incident("A"), incident("B"), incident("C")],
      2
    );
    expect(result).toHaveLength(2);
    expect(result.map((r) => r.type)).toEqual(["A", "B"]);
    expect(result.find((r) => r.type === "Outros")).toBeUndefined();
  });

  it("labels blank types as 'Não identificado'", () => {
    const result = aggregateByType([incident("  ")]);
    expect(result[0].type).toBe("Não identificado");
  });

  it("returns an empty array for no incidents", () => {
    expect(aggregateByType([])).toEqual([]);
  });
});
