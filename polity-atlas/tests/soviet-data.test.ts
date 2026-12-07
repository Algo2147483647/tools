import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { geoContains } from 'd3-geo';
import { activeAt, mergeDatasets, type HistoricalDate } from '../src/domain';
import { sphericalGeometry } from '../src/geo';
import { resolvedDataset } from './resolvedDataset';

const raw = JSON.parse(readFileSync('public/data/union-of-soviet-socialist-republics.json', 'utf8'));
const polity = resolvedDataset(raw).polities[0];
const hits = (date: HistoricalDate, point: [number, number]) => polity.territories
  .filter(t => activeAt(t.period, date) && geoContains(sphericalGeometry(t.geometry), point));
const types = (date: HistoricalDate, point: [number, number]) => hits(date, point).map(t => t.controlType);

describe('Soviet control atlas', () => {
  it('retains the event identity exactly once and does not confuse 1917 with USSR foundation', () => {
    const manifest = JSON.parse(readFileSync('public/data/index.json', 'utf8'));
    const all = mergeDatasets(manifest.files.map((f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'))));
    expect(all.filter(p => p.id === 'union-of-soviet-socialist-republics')).toHaveLength(1);
    expect(activeAt(polity.existence, { year: 1917, month: 11, day: 6 })).toBe(false);
    expect(activeAt(polity.existence, { year: 1917, month: 11, day: 7 })).toBe(true);
    expect(activeAt(polity.existence, { year: 1991, month: 12, day: 26 })).toBe(false);
    expect(hits({ year: 1917, month: 12 }, [37.62, 55.75])).toHaveLength(0);
  });

  it('covers each source year without substituting old imperial territory in 1917', () => {
    for (let year = 1918; year <= 1991; year++) {
      expect(hits({ year, month: 7, day: 1 }, [37.62, 55.75]), String(year)).toHaveLength(1);
    }
    expect(types({ year: 1918 }, [37.62, 55.75])).toEqual(['unknown']);
    expect(types({ year: 1930 }, [37.62, 55.75])).toEqual(['direct']);
    expect(hits({ year: 1919 }, [73.37, 54.99])).toHaveLength(0); // White Omsk
    expect(hits({ year: 1991, month: 12, day: 21 }, [37.62, 55.75])).toHaveLength(0);
  });

  it('dates Baltic occupation and distinguishes administration from military control', () => {
    const tallinn: [number, number] = [24.75, 59.44];
    expect(hits({ year: 1940, month: 6, day: 16 }, tallinn)).toHaveLength(0);
    expect(types({ year: 1940, month: 6, day: 17 }, tallinn)).toEqual(['military']);
    expect(types({ year: 1940, month: 8, day: 6 }, tallinn)).toEqual(['direct']);
    expect(hits({ year: 1991, month: 9, day: 6 }, tallinn)).toHaveLength(0);
  });

  it('preserves wartime loss/recovery and does not backdate Tuva incorporation', () => {
    expect(types({ year: 1940, month: 7 }, [30.52, 50.45])).toEqual(['direct']);
    expect(hits({ year: 1943, month: 7 }, [30.52, 50.45])).toHaveLength(0);
    expect(types({ year: 1944, month: 7 }, [30.52, 50.45])).toEqual(['direct']);
    expect(types({ year: 1944, month: 10, day: 10 }, [94.45, 51.7])).toEqual(['indirect']);
    expect(types({ year: 1944, month: 10, day: 11 }, [94.45, 51.7])).toEqual(['direct']);
    expect(types({ year: 1930 }, [166.44, 68.06])).toEqual(['direct']); // inland Chukotka
    expect(types({ year: 1930 }, [-175, 66])).toEqual(['direct']); // other side of antimeridian
  });

  it('does not annex foreign occupations into direct control or fill countries wholesale', () => {
    expect(types({ year: 1943 }, [46.29, 38.08])).toEqual(['military']); // Tabriz
    expect(hits({ year: 1943 }, [51.4, 35.7])).toHaveLength(0); // no invented Tehran footprint
    expect(types({ year: 1946, month: 2 }, [126.6, 45.75])).toEqual(['military']); // Harbin
    expect(hits({ year: 1947 }, [126.6, 45.75])).toHaveLength(0);
    expect(types({ year: 1980 }, [69.17, 34.55])).toEqual(['military']); // Kabul
    expect(hits({ year: 1980 }, [70.8, 37.1])).toHaveLength(0); // Badakhshan not whole-country fill
    expect(hits({ year: 1989, month: 2, day: 15 }, [69.17, 34.55])).toHaveLength(0);
  });

  it('keeps the Bornholm endpoint and the German occupation/dependency transition', () => {
    const bornholm: [number, number] = [14.92, 55.1];
    expect(types({ year: 1946, month: 4, day: 4 }, bornholm)).toEqual(['military']);
    expect(hits({ year: 1946, month: 4, day: 5 }, bornholm)).toHaveLength(0);
    expect(types({ year: 1949, month: 10, day: 6 }, [12.37, 51.34])).toEqual(['military']);
    expect(types({ year: 1949, month: 10, day: 7 }, [12.37, 51.34])).toEqual(['indirect']);
    expect(hits({ year: 1990 }, [12.37, 51.34])).toHaveLength(0);
  });

  it('distinguishes postwar military administration from later oblast incorporation', () => {
    const konigsberg: [number, number] = [20.5, 54.71];
    const sakhalin: [number, number] = [142.74, 46.96];
    expect(hits({ year: 1945, month: 1 }, konigsberg)).toHaveLength(0);
    expect(types({ year: 1945, month: 6 }, konigsberg)).toEqual(['military']);
    expect(types({ year: 1946, month: 4, day: 7 }, konigsberg)).toEqual(['direct']);
    expect(hits({ year: 1945, month: 8, day: 1 }, sakhalin)).toHaveLength(0);
    expect(types({ year: 1945, month: 9, day: 3 }, sakhalin)).toEqual(['military']);
    expect(types({ year: 1946, month: 2, day: 2 }, sakhalin)).toEqual(['direct']);
  });

  it('distinguishes the Hungarian and Czechoslovak interventions from later dependency', () => {
    expect(types({ year: 1956, month: 12 }, [19.04, 47.5])).toEqual(['military']);
    expect(types({ year: 1958 }, [19.04, 47.5])).toEqual(['indirect']);
    expect(types({ year: 1968, month: 9 }, [14.42, 50.08])).toEqual(['military']);
    expect(types({ year: 1969 }, [14.42, 50.08])).toEqual(['indirect']);
    expect(hits({ year: 1990 }, [14.42, 50.08])).toHaveLength(0);
  });

  it('has finite half-open intervals, provenance for every record and no claim-only fill', () => {
    const provenance = JSON.parse(readFileSync('scripts/soviet-provenance.json', 'utf8'));
    expect(new Set(provenance.records.map((r: { id: string }) => r.id)))
      .toEqual(new Set(polity.territories.map(t => t.id)));
    for (const t of polity.territories) {
      expect(t.period.end).not.toBeNull();
      expect(activeAt(t.period, t.period.end!)).toBe(false);
      expect(t.controlType).not.toBe('claimed');
    }
  });
});
