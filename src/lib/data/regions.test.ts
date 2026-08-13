import { describe, it, expect } from "vitest";
import { aggregateByNeighborhood, neighborhoodDataToRegionData } from "./regions";
import type { Incident } from "$lib/data/ui-types";
import type { NeighborhoodDataItem } from "$lib/data/api-types";

function incident(neighborhood: string, fatalities = 0): Incident {
  return {
    id: `id-${Math.random()}`,
    date: "2024-01-01",
    time: "12:00",
    region: "Rio de Janeiro",
    neighborhood,
    address: `Rua Exemplo, ${neighborhood}`,
    type: "Tiroteio",
    fatalities,
    injuries: 0,
    policePresent: false,
    latitude: 0,
    longitude: 0,
  };
}

describe("aggregateByNeighborhood", () => {
  it("counts incidents and sums fatalities per neighborhood", () => {
    const result = aggregateByNeighborhood([
      incident("Maré", 1),
      incident("Maré", 2),
      incident("Rocinha", 0),
    ]);
    const mare = result.find((r) => r.region === "Maré")!;
    expect(mare.incidents).toBe(2);
    expect(mare.fatalities).toBe(3);
  });

  it("sorts by incident count descending", () => {
    const result = aggregateByNeighborhood([
      incident("A"),
      incident("B"),
      incident("B"),
      incident("C"),
      incident("C"),
      incident("C"),
    ]);
    expect(result.map((r) => r.region)).toEqual(["C", "B", "A"]);
  });

  it("rolls everything past topN into an 'Outros' bucket", () => {
    // 3 neighborhoods, topN = 1 → 1 kept + Outros
    const result = aggregateByNeighborhood(
      [incident("A"), incident("A"), incident("B"), incident("C")],
      1
    );
    expect(result).toHaveLength(2);
    expect(result[0].region).toBe("A");
    const outros = result.find((r) => r.region === "Outros")!;
    expect(outros.incidents).toBe(2); // B + C
  });

  it("does not add 'Outros' when within topN", () => {
    const result = aggregateByNeighborhood([incident("A"), incident("B")], 8);
    expect(result.find((r) => r.region === "Outros")).toBeUndefined();
  });

  it("labels blank neighborhoods as 'Não identificado'", () => {
    const result = aggregateByNeighborhood([incident("  ")]);
    expect(result[0].region).toBe("Não identificado");
  });
});

describe("neighborhoodDataToRegionData", () => {
  const items: NeighborhoodDataItem[] = [
    { neighborhood: "A", incidents: 10, fatalities: 2 },
    { neighborhood: "B", incidents: 5, fatalities: 1 },
    { neighborhood: "C", incidents: 3, fatalities: 0 },
  ];

  it("re-sorts by incidents and keeps topN", () => {
    const result = neighborhoodDataToRegionData([items[2], items[0], items[1]], 2);
    expect(result.map((r) => r.region)).toEqual(["A", "B", "Outros"]);
    const outros = result.find((r) => r.region === "Outros")!;
    expect(outros.incidents).toBe(3); // C
  });

  it("produces the same topN+Outros shape as the client-side path", () => {
    const result = neighborhoodDataToRegionData(items, 8);
    expect(result).toHaveLength(3);
    expect(result.find((r) => r.region === "Outros")).toBeUndefined();
    expect(result.every((r) => typeof r.color === "string")).toBe(true);
  });
});
