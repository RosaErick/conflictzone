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

/**
 * Transform API occurrence to frontend Incident model
 */
export function transformOccurrence(occurrence: ApiOccurrence): Incident {
  const dateObj = new Date(occurrence.date);

  return {
    id: occurrence.id,
    date: dateObj.toISOString().split('T')[0], // YYYY-MM-DD
    time: dateObj.toTimeString().slice(0, 5), // HH:mm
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
