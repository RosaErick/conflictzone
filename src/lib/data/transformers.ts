/**
 * Data Transformers
 *
 * Transform API responses to frontend models.
 */

import type { ApiOccurrence, MonthlyDataItem, CityDataItem } from '$lib/data/api-types';
import type { Incident, MonthlyData, RegionData } from '$lib/data/ui-types';

// Chart colors for regions (using CSS variables)
const REGION_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * `ApiOccurrence` → `Incident`.
 *
 * ## Data e hora saem do MESMO fuso
 *
 * A versão portada do React fazia:
 *
 * ```
 * date: dateObj.toISOString().split('T')[0]   // ← UTC
 * time: dateObj.toTimeString().slice(0, 5)    // ← LOCAL
 * ```
 *
 * ...e o par resultante não corresponde a instante nenhum. Para
 * `2026-08-13T01:00:00Z` lido em São Paulo (UTC−3) isso exibia
 * `2026-08-13 22:00`, quando o instante real é **12/08 às 22:00** — um dia
 * inteiro de erro, e não num caso de borda exótico: acontece com toda
 * ocorrência entre 21h e meia-noite, que é justamente a faixa de pico.
 *
 * O estrago passava da tabela: `filterByTimeOfDay` filtra por `time`, e
 * `aggregateHourWeekday` remonta `date` + `time` para posicionar a célula da
 * grade hora×dia. Ou seja, a figura "quando acontecem" empurrava a madrugada
 * para o dia seguinte.
 *
 * Agora os dois campos vêm dos componentes **locais** do mesmo `Date`, que é a
 * mesma convenção que `lib/data/heatmap.ts` já usava para ler de volta.
 */
export function transformOccurrence(occurrence: ApiOccurrence): Incident {
  const dateObj = new Date(occurrence.date);

  return {
    id: occurrence.id,
    date: `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`,
    time: `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`,
    region: occurrence.city,
    neighborhood: occurrence.neighborhood,
    address: occurrence.address ?? '',
    type: occurrence.type,
    fatalities: occurrence.fatalities,
    injuries: occurrence.injuries,
    policePresent: occurrence.policePresent,
    latitude: occurrence.lat,
    longitude: occurrence.lng,
  };
}

/**
 * Transform array of API occurrences
 */
export function transformOccurrences(occurrences: ApiOccurrence[]): Incident[] {
  return occurrences.map(transformOccurrence);
}

/**
 * Transform API monthly data to frontend MonthlyData model
 */
export function transformMonthlyData(data: MonthlyDataItem[]): MonthlyData[] {
  const monthNames: Record<string, string> = {
    '01': 'Jan',
    '02': 'Fev',
    '03': 'Mar',
    '04': 'Abr',
    '05': 'Mai',
    '06': 'Jun',
    '07': 'Jul',
    '08': 'Ago',
    '09': 'Set',
    '10': 'Out',
    '11': 'Nov',
    '12': 'Dez',
  };

  return data.map((item) => {
    const monthNum = item.month.split('-')[1]; // Extract MM from YYYY-MM
    return {
      month: monthNames[monthNum] || monthNum,
      incidents: item.incidents,
      fatalities: item.fatalities,
      injuries: item.injuries,
    };
  });
}

/**
 * Transform API city data to frontend RegionData model
 */
export function transformCityData(data: CityDataItem[]): RegionData[] {
  return data.map((item, index) => ({
    region: item.city,
    incidents: item.incidents,
    fatalities: item.fatalities,
    color: REGION_COLORS[index % REGION_COLORS.length],
  }));
}
