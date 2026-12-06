import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, datasetSchema, dayNumber } from '../src/domain';
import { sphericalGeometry } from '../src/geo';

const polity = datasetSchema.parse(JSON.parse(readFileSync('public/data/republic-of-china.json', 'utf8'))).polities[0];
const mainland = polity.territories.filter(t => t.id.startsWith('mainland-'));
const record = (date: string) => mainland.find(t => t.id === `mainland-${date}`)!;
const contains = (date: string, point: [number, number]) => geoContains(sphericalGeometry(record(date).geometry), point);

describe('ROC documented mainland observations', () => {
  it('keeps three dated mainland observations and the existing eight island records together', () => {
    expect(mainland.map(t => t.id)).toEqual(['mainland-1946-08-01', 'mainland-1946-11-11', 'mainland-1947-08-15']);
    expect(polity.territories.filter(t => !t.id.startsWith('mainland-'))).toHaveLength(8);
    expect(polity.id).toBe('republic-of-china');
  });

  it('does not forward-fill a snapshot to the next map or across unknown years', () => {
    for (const territory of mainland) {
      expect(activeAt(territory.period, territory.period.start)).toBe(true);
      expect(dayNumber(territory.period.end!) - dayNumber(territory.period.start)).toBe(1);
      
      expect(activeAt(territory.period, territory.period.end!)).toBe(false);
    }
    for (const time of [{ year: 1912 }, { year: 1927 }, { year: 1937 }, { year: 1946, month: 9 }, { year: 1947, month: 8, day: 16 }, { year: 1949 }]) {
      expect(mainland.some(t => activeAt(t.period, time))).toBe(false);
    }
  });

  it('contains representative mapped mainland locations without turning garrison points into areas', () => {
    expect(contains('1946-08-01', [118.797, 32.061])).toBe(true); // Nanjing
    expect(contains('1946-08-01', [108.94, 34.34])).toBe(true); // Xi'an
    expect(contains('1946-08-01', [116.407, 39.904])).toBe(false); // Beijing: point / mixed-area evidence in this map
    expect(contains('1946-11-11', [114.305, 30.593])).toBe(true); // Wuhan
    expect(contains('1946-11-11', [106.551, 29.563])).toBe(true); // Chongqing
    expect(contains('1947-08-15', [116.407, 39.904])).toBe(true); // Beijing
    expect(contains('1947-08-15', [125.324, 43.817])).toBe(true); // Changchun
    for (const date of ['1946-08-01', '1946-11-11', '1947-08-15']) {
      expect(contains(date, [121.474, 31.23])).toBe(true); // Shanghai
      for (const outside of [[126.643, 45.757], [91.14, 29.65], [106.917, 47.919], [125.76, 39.039], [123, 36]] as [number, number][]) {
        expect(contains(date, outside)).toBe(false); // Harbin, Lhasa, Ulaanbaatar, Pyongyang, Yellow Sea
      }
    }
  });

  it('preserves the Taiping withdrawal gap independently of mainland records', () => {
    const taiping = polity.territories.filter(t => t.id.startsWith('taiping-'));
    expect(taiping.some(t => activeAt(t.period, { year: 1951 }))).toBe(false);
    expect(taiping.some(t => activeAt(t.period, { year: 1956, month: 7, day: 21 }))).toBe(true);
  });
});
