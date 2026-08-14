import { describe, it, expect } from "vitest";
import {
  transformOccurrence,
  transformOccurrences,
  transformMonthlyData,
  transformCityData,
} from "./transformers";
import type { ApiOccurrence, MonthlyDataItem, CityDataItem } from "$lib/data/api-types";

const occurrence: ApiOccurrence = {
  id: "FC-1",
  lat: -22.9,
  lng: -43.2,
  address: "Rua X",
  date: "2024-05-13T14:32:00.000Z",
  type: "Tiroteio",
  fatalities: 2,
  injuries: 1,
  policePresent: true,
  neighborhood: "Maré",
  city: "Rio de Janeiro",
  weight: 1,
};

describe("transformOccurrence", () => {
  it("maps API occurrence to the UI Incident model", () => {
    const incident = transformOccurrence(occurrence);
    expect(incident.id).toBe("FC-1");
    expect(incident.region).toBe("Rio de Janeiro");
    expect(incident.neighborhood).toBe("Maré");
    expect(incident.latitude).toBe(-22.9);
    expect(incident.longitude).toBe(-43.2);
    expect(incident.fatalities).toBe(2);
  });

  it("splits the ISO datetime into date (YYYY-MM-DD) and time (HH:mm)", () => {
    const incident = transformOccurrence(occurrence);
    expect(incident.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(incident.time).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe("transformOccurrences", () => {
  it("maps an array preserving order", () => {
    const result = transformOccurrences([occurrence, { ...occurrence, id: "FC-2" }]);
    expect(result.map((i) => i.id)).toEqual(["FC-1", "FC-2"]);
  });
});

describe("transformMonthlyData", () => {
  it("translates YYYY-MM into PT-BR month abbreviations", () => {
    const data: MonthlyDataItem[] = [
      { month: "2024-01", incidents: 10, fatalities: 1, injuries: 2 },
      { month: "2024-12", incidents: 5, fatalities: 0, injuries: 1 },
    ];
    const result = transformMonthlyData(data);
    expect(result[0].month).toBe("Jan");
    expect(result[1].month).toBe("Dez");
    expect(result[0].incidents).toBe(10);
  });
});

describe("transformCityData", () => {
  it("assigns rotating colors and maps city → region", () => {
    const data: CityDataItem[] = [
      { city: "Rio de Janeiro", incidents: 100, fatalities: 10 },
      { city: "Niterói", incidents: 50, fatalities: 5 },
    ];
    const result = transformCityData(data);
    expect(result[0].region).toBe("Rio de Janeiro");
    expect(result[0].color).toBeTruthy();
    expect(result[1].color).toBeTruthy();
  });
});

describe("data e hora no mesmo fuso", () => {
  // A versão anterior montava `date` em UTC e `time` em local, e o par não
  // correspondia a instante nenhum. Estes testes são independentes de fuso: em
  // vez de fixar TZ, afirmam a *propriedade* — o par (date, time) tem que
  // remontar o mesmo instante local de origem, em qualquer fuso.
  it("não empurra a madrugada para o dia seguinte", () => {
    // 01:00Z = 22:00 do dia ANTERIOR em São Paulo (UTC−3).
    const incident = transformOccurrence({
      ...occurrence,
      date: "2026-08-13T01:00:00Z",
    });
    const asDate = new Date(`${incident.date}T${incident.time}`);
    const real = new Date("2026-08-13T01:00:00Z");
    // O par (date, time) tem que remontar o mesmo instante local de origem.
    expect(asDate.getFullYear()).toBe(real.getFullYear());
    expect(asDate.getMonth()).toBe(real.getMonth());
    expect(asDate.getDate()).toBe(real.getDate());
    expect(asDate.getHours()).toBe(real.getHours());
  });

  it("o par (date, time) sempre remonta o instante original", () => {
    for (const iso of [
      "2026-01-01T00:30:00Z",
      "2026-06-15T12:00:00Z",
      "2026-12-31T23:45:00Z",
      "2026-08-13T02:59:00Z",
    ]) {
      const incident = transformOccurrence({ ...occurrence, date: iso });
      const remounted = new Date(`${incident.date}T${incident.time}`);
      const original = new Date(iso);
      expect(remounted.getDate()).toBe(original.getDate());
      expect(remounted.getHours()).toBe(original.getHours());
    }
  });
});
